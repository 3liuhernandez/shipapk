#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { ShipApkStack } from "../lib/shipapk-stack";

const app = new cdk.App();

new ShipApkStack(app, "ShipApkStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT || "233020277180",
    region: "us-east-2",
  },
  description: "ShipAPK Serverless Android Distribution & Dual Update Platform (Hackathon MVP)",
});
