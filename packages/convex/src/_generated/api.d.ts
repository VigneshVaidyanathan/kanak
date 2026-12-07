/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as aiChat from "../aiChat.js";
import type * as aiChats from "../aiChats.js";
import type * as aiQuery from "../aiQuery.js";
import type * as aiRules from "../aiRules.js";
import type * as auth from "../auth.js";
import type * as bankAccounts from "../bankAccounts.js";
import type * as budgets from "../budgets.js";
import type * as categories from "../categories.js";
import type * as csvMapping from "../csvMapping.js";
import type * as http from "../http.js";
import type * as index from "../index.js";
import type * as lib_aiPatterns from "../lib/aiPatterns.js";
import type * as lib_aiPrompt from "../lib/aiPrompt.js";
import type * as lib_aiTools from "../lib/aiTools.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_ruleMatcher from "../lib/ruleMatcher.js";
import type * as lib_sse from "../lib/sse.js";
import type * as migrations from "../migrations.js";
import type * as seedDemo from "../seedDemo.js";
import type * as transactionRules from "../transactionRules.js";
import type * as transactionUploads from "../transactionUploads.js";
import type * as transactions from "../transactions.js";
import type * as userSettings from "../userSettings.js";
import type * as users from "../users.js";
import type * as wealth from "../wealth.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  aiChat: typeof aiChat;
  aiChats: typeof aiChats;
  aiQuery: typeof aiQuery;
  aiRules: typeof aiRules;
  auth: typeof auth;
  bankAccounts: typeof bankAccounts;
  budgets: typeof budgets;
  categories: typeof categories;
  csvMapping: typeof csvMapping;
  http: typeof http;
  index: typeof index;
  "lib/aiPatterns": typeof lib_aiPatterns;
  "lib/aiPrompt": typeof lib_aiPrompt;
  "lib/aiTools": typeof lib_aiTools;
  "lib/auth": typeof lib_auth;
  "lib/ruleMatcher": typeof lib_ruleMatcher;
  "lib/sse": typeof lib_sse;
  migrations: typeof migrations;
  seedDemo: typeof seedDemo;
  transactionRules: typeof transactionRules;
  transactionUploads: typeof transactionUploads;
  transactions: typeof transactions;
  userSettings: typeof userSettings;
  users: typeof users;
  wealth: typeof wealth;
  workspaces: typeof workspaces;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
