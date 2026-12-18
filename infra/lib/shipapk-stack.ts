import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as apigwv2 from "aws-cdk-lib/aws-apigatewayv2";
import { HttpUserPoolAuthorizer } from "aws-cdk-lib/aws-apigatewayv2-authorizers";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

export class ShipApkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const backendHandlersDir = path.join(__dirname, "../../backend/src/handlers");
    const backendLockFile = path.join(__dirname, "../../backend/package-lock.json");

    // 1. Frontend Static Hosting (Private S3 + CloudFront OAC with Security Headers & SPA routing)
    const frontendBucket = new s3.Bucket(this, "FrontendBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const distribution = new cloudfront.Distribution(this, "FrontendDistribution", {
      comment: "ShipAPK Web App (Dashboard + Public Store)",
      defaultRootObject: "index.html",
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(frontendBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
          ttl: cdk.Duration.seconds(0),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: "/index.html",
          ttl: cdk.Duration.seconds(0),
        },
      ],
    });

    const allowedWebOrigins = [
      `https://${distribution.distributionDomainName}`,
      "http://localhost:5173",
      "http://localhost:8081",
    ];

    // 2. S3 Storage Bucket for APKs, OTA zip bundles, icons & screenshots
    const storageBucket = new s3.Bucket(this, "StorageBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      lifecycleRules: [
        {
          id: "AbortIncompleteMultipartUploads",
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
        },
      ],
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.PUT,
            s3.HttpMethods.HEAD,
          ],
          allowedOrigins: allowedWebOrigins,
          allowedHeaders: ["Content-Type", "Authorization", "x-amz-*"],
          exposedHeaders: ["ETag"],
          maxAge: 3000,
        },
      ],
    });

    // 2. DynamoDB Tables (On-Demand)
    const appsTable = new dynamodb.Table(this, "ShipApkAppsTable", {
      tableName: "ShipApkApps",
      partitionKey: { name: "appId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    appsTable.addGlobalSecondaryIndex({
      indexName: "SlugIndex",
      partitionKey: { name: "slug", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    appsTable.addGlobalSecondaryIndex({
      indexName: "OwnerIndex",
      partitionKey: { name: "ownerId", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const releasesTable = new dynamodb.Table(this, "ShipApkReleasesTable", {
      tableName: "ShipApkReleases",
      partitionKey: { name: "appId", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "releaseId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Helper for consistent Node.js 22 Lambda bundling
    const createHandler = (
      constructId: string,
      fileName: string,
      extraEnv: Record<string, string> = {}
    ): NodejsFunction => {
      const logGroup = new logs.LogGroup(this, `${constructId}Logs`, {
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      });

      return new NodejsFunction(this, constructId, {
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        entry: path.join(backendHandlersDir, fileName),
        handler: "handler",
        memorySize: 256,
        timeout: cdk.Duration.seconds(15),
        logGroup,
        depsLockFilePath: backendLockFile,
        bundling: {
          minify: true,
          sourceMap: true,
          target: "node22",
          externalModules: [],
        },
        environment: {
          APPS_TABLE: appsTable.tableName,
          RELEASES_TABLE: releasesTable.tableName,
          STORAGE_BUCKET: storageBucket.bucketName,
          NODE_OPTIONS: "--enable-source-maps",
          ...extraEnv,
        },
      });
    };

    // 3. Cognito User Pool (Developer Auth) + Auto-Confirm PreSignUp Trigger
    const preSignUpLogGroup = new logs.LogGroup(this, "PreSignUpFnLogs", {
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const preSignUpFn = new NodejsFunction(this, "PreSignUpFn", {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.join(backendHandlersDir, "preSignUp.ts"),
      handler: "handler",
      memorySize: 128,
      timeout: cdk.Duration.seconds(5),
      logGroup: preSignUpLogGroup,
      depsLockFilePath: backendLockFile,
      bundling: {
        minify: true,
        target: "node22",
      },
    });

    const userPool = new cognito.UserPool(this, "DeveloperUserPool", {
      userPoolName: "ShipApkDevelopers",
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
        fullname: { required: false, mutable: true },
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireDigits: true,
        requireUppercase: false,
        requireSymbols: false,
      },
      lambdaTriggers: {
        preSignUp: preSignUpFn,
      },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    const userPoolClient = userPool.addClient("WebAppClient", {
      userPoolClientName: "shipapk-web-client",
      generateSecret: false,
      authFlows: {
        userPassword: true,
        userSrp: true,
      },
      accessTokenValidity: cdk.Duration.hours(12),
      idTokenValidity: cdk.Duration.hours(12),
      refreshTokenValidity: cdk.Duration.days(30),
    });

    // 4. API Lambda Functions + Least-Privilege Grants
    const appsFn = createHandler("AppsFn", "apps.ts");
    appsTable.grantReadWriteData(appsFn);
    releasesTable.grantReadWriteData(appsFn);
    storageBucket.grantRead(appsFn);
    storageBucket.grantDelete(appsFn);

    const uploadUrlFn = createHandler("UploadUrlFn", "uploadUrl.ts");
    appsTable.grantReadData(uploadUrlFn);
    storageBucket.grantPut(uploadUrlFn);

    const releasesFn = createHandler("ReleasesFn", "releases.ts");
    appsTable.grantReadWriteData(releasesFn);
    releasesTable.grantReadWriteData(releasesFn);
    storageBucket.grantRead(releasesFn);

    const publicStoreFn = createHandler("PublicStoreFn", "publicStore.ts");
    appsTable.grantReadData(publicStoreFn);
    releasesTable.grantReadData(publicStoreFn);
    storageBucket.grantRead(publicStoreFn);

    const checkUpdateFn = createHandler("CheckUpdateFn", "checkUpdate.ts");
    appsTable.grantReadData(checkUpdateFn);
    releasesTable.grantReadData(checkUpdateFn);
    storageBucket.grantRead(checkUpdateFn);

    // 5. API Gateway HTTP API + Cognito JWT Authorizer + Cost-Protection Throttling
    const httpApi = new apigwv2.HttpApi(this, "ShipApkHttpApi", {
      apiName: "ShipApkApi",
      corsPreflight: {
        allowOrigins: allowedWebOrigins,
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.PUT,
          apigwv2.CorsHttpMethod.DELETE,
          apigwv2.CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ["Content-Type", "Authorization", "x-api-key"],
        maxAge: cdk.Duration.hours(1),
      },
    });

    if (httpApi.defaultStage) {
      const cfnStage = httpApi.defaultStage.node.defaultChild as apigwv2.CfnStage;
      cfnStage.defaultRouteSettings = {
        throttlingBurstLimit: 50,
        throttlingRateLimit: 25,
      };
    }

    const jwtAuthorizer = new HttpUserPoolAuthorizer("CognitoJwtAuthorizer", userPool, {
      userPoolClients: [userPoolClient],
    });

    const appsIntegration = new HttpLambdaIntegration("AppsIntegration", appsFn);
    const uploadUrlIntegration = new HttpLambdaIntegration("UploadUrlIntegration", uploadUrlFn);
    const releasesIntegration = new HttpLambdaIntegration("ReleasesIntegration", releasesFn);
    const publicStoreIntegration = new HttpLambdaIntegration(
      "PublicStoreIntegration",
      publicStoreFn
    );
    const checkUpdateIntegration = new HttpLambdaIntegration(
      "CheckUpdateIntegration",
      checkUpdateFn
    );

    // Authenticated developer routes
    httpApi.addRoutes({
      path: "/apps",
      methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.POST],
      integration: appsIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: "/apps/{appId}",
      methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT, apigwv2.HttpMethod.DELETE],
      integration: appsIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: "/apps/{appId}/rotate-key",
      methods: [apigwv2.HttpMethod.POST],
      integration: appsIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: "/apps/{appId}/upload-url",
      methods: [apigwv2.HttpMethod.POST],
      integration: uploadUrlIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: "/apps/{appId}/releases",
      methods: [apigwv2.HttpMethod.POST],
      integration: releasesIntegration,
      authorizer: jwtAuthorizer,
    });

    // Public showcase routes
    httpApi.addRoutes({
      path: "/public/apps",
      methods: [apigwv2.HttpMethod.GET],
      integration: publicStoreIntegration,
    });

    httpApi.addRoutes({
      path: "/public/apps/{slug}",
      methods: [apigwv2.HttpMethod.GET],
      integration: publicStoreIntegration,
    });

    // Agnostic mobile update check endpoint (x-api-key auth inside handler)
    httpApi.addRoutes({
      path: "/v1/apps/{appId}/check-update",
      methods: [apigwv2.HttpMethod.GET],
      integration: checkUpdateIntegration,
    });

    // 6. Stack Outputs
    new cdk.CfnOutput(this, "ApiUrl", {
      value: httpApi.apiEndpoint,
      description: "ShipAPK HTTP API Gateway base URL",
    });

    new cdk.CfnOutput(this, "StorageBucketName", {
      value: storageBucket.bucketName,
      description: "S3 bucket for APKs, OTA bundles, icons, and screenshots",
    });

    new cdk.CfnOutput(this, "AppsTableName", {
      value: appsTable.tableName,
    });

    new cdk.CfnOutput(this, "ReleasesTableName", {
      value: releasesTable.tableName,
    });

    new cdk.CfnOutput(this, "UserPoolId", {
      value: userPool.userPoolId,
    });

    new cdk.CfnOutput(this, "UserPoolClientId", {
      value: userPoolClient.userPoolClientId,
    });

    new cdk.CfnOutput(this, "FrontendBucketName", {
      value: frontendBucket.bucketName,
    });

    new cdk.CfnOutput(this, "FrontendDistributionId", {
      value: distribution.distributionId,
    });

    new cdk.CfnOutput(this, "FrontendUrl", {
      value: `https://${distribution.distributionDomainName}`,
    });
  }
}
