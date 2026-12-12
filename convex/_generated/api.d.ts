/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as branding from "../branding.js";
import type * as collect from "../collect.js";
import type * as domainProvider from "../domainProvider.js";
import type * as domains from "../domains.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_analytics from "../lib/analytics.js";
import type * as lib_collect from "../lib/collect.js";
import type * as lib_delivery from "../lib/delivery.js";
import type * as lib_domain from "../lib/domain.js";
import type * as lib_slug from "../lib/slug.js";
import type * as lib_thankYou from "../lib/thankYou.js";
import type * as permissionRequests from "../permissionRequests.js";
import type * as projects from "../projects.js";
import type * as submissionEmails from "../submissionEmails.js";
import type * as testimonials from "../testimonials.js";
import type * as users from "../users.js";
import type * as webhookDelivery from "../webhookDelivery.js";
import type * as webhooks from "../webhooks.js";
import type * as widgets from "../widgets.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  branding: typeof branding;
  collect: typeof collect;
  domainProvider: typeof domainProvider;
  domains: typeof domains;
  "lib/access": typeof lib_access;
  "lib/analytics": typeof lib_analytics;
  "lib/collect": typeof lib_collect;
  "lib/delivery": typeof lib_delivery;
  "lib/domain": typeof lib_domain;
  "lib/slug": typeof lib_slug;
  "lib/thankYou": typeof lib_thankYou;
  permissionRequests: typeof permissionRequests;
  projects: typeof projects;
  submissionEmails: typeof submissionEmails;
  testimonials: typeof testimonials;
  users: typeof users;
  webhookDelivery: typeof webhookDelivery;
  webhooks: typeof webhooks;
  widgets: typeof widgets;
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

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authGoogle: import("@convex-dev/auth/components/google/_generated/component.js").ComponentApi<"authGoogle">;
  authGithub: import("@convex-dev/auth/components/github/_generated/component.js").ComponentApi<"authGithub">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
