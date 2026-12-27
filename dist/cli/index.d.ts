#!/usr/bin/env node
import { Command } from 'commander';
export declare const CLI_VERSION: string;
export declare function buildProgram(): Command;
export declare function main(argv?: string[]): Promise<void>;
