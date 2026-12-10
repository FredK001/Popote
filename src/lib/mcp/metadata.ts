import { getPublicOrigin, metadataCorsOptionsRequestHandler, protectedResourceHandler } from "mcp-handler";
import { publicEnv } from "@/lib/env";

/** Path of the RFC 9728 document for the /mcp resource (path-suffixed, as MCP clients look it up). */
export const RESOURCE_METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

/**
 * Protected Resource Metadata for /mcp: the resource is the connector URL itself,
 * and tokens come from the Supabase Auth OAuth 2.1 server (discovery, dynamic
 * client registration, PKCE). On the VPS (api.kristof.works) the issuer is the API origin
 * itself: Caddy maps /.well-known/oauth-authorization-server and /oauth/* to /auth/v1
 * (kristof-works docs/infra.md), as for the cave's connector.
 */
export function resourceMetadata(req: Request) {
  return protectedResourceHandler({
    authServerUrls: [publicEnv.supabaseUrl()],
    resourceUrl: `${getPublicOrigin(req)}/mcp`,
  })(req);
}

export const metadataOptions = metadataCorsOptionsRequestHandler();
