import type { ProviderPreset } from "@org-tools/types";
import Image from "next/image";
import { SiAuth0, SiOpenid } from "react-icons/si";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";

export const providerGuides = {
  authentik: {
    name: "Authentik",
    issuer: "https://id.example.test/application/o/org-tools/",
    setup:
      "Create an application with an OAuth2/OIDC provider. Select a confidential client, a signing key and a strict redirect URI. Use the per-application issuer with its trailing slash.",
    claims: "Map verified addresses to email_verified in the email scope.",
  },
  authelia: {
    name: "Authelia",
    issuer: "https://auth.example.test",
    setup:
      "Add a confidential client under identity_providers.oidc.clients. Set redirect_uris, enable code and include fragment in response_modes. Store the hashed secret in Authelia.",
    claims:
      "Enter the original secret here. Allow openid, email and profile. UserInfo must return the verified email.",
  },
  logto: {
    name: "Logto",
    issuer: "https://tenant.example.test/oidc",
    setup:
      "Create a Traditional Web application. Add the redirect URI and use the App ID and App secret. Copy the issuer ending in /oidc and use ES384 signing.",
    claims: "Enable email verification and include the verified address in the ID token.",
  },
  keycloak: {
    name: "Keycloak",
    issuer: "https://id.example.test/realms/team",
    setup:
      "In your realm, create an OpenID Connect client. Enable Client authentication and Standard flow. Add the valid redirect URI and copy the secret from Credentials.",
    claims: "Enable Verify email and include the email client scope.",
  },
  auth0: {
    name: "Auth0",
    issuer: "https://tenant.example.test/",
    setup:
      "Create a Regular Web Application. Add the URI to Allowed Callback URLs. Select Basic client authentication and copy the issuer with its trailing slash.",
    claims: "Use verified email and RS256.",
  },
  custom: {
    name: "OpenID Connect",
    issuer: "https://id.example.test",
    setup:
      "Register a confidential OIDC client with this exact redirect URI. Use the HTTPS issuer from discovery and sign ID tokens with RS256.",
    claims: "Include email and email_verified set to true for verified addresses.",
  },
} as const satisfies Record<
  ProviderPreset,
  { name: string; issuer: string; setup: UiTextKey; claims: UiTextKey }
>;

export function ProviderLogo({ preset }: { preset: ProviderPreset }) {
  return (
    <span
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-white p-1"
      aria-hidden="true"
      data-screenshot-raster-noise="provider-logo"
    >
      {preset === "custom" ? (
        <SiOpenid className="!size-5 text-[#F78C13]" />
      ) : preset === "auth0" ? (
        <SiAuth0 className="!size-5 text-[#EB5424]" />
      ) : (
        <Image
          unoptimized
          width={20}
          height={20}
          className="size-5 object-contain"
          alt=""
          src={`/providers/${preset}.svg`}
        />
      )}
    </span>
  );
}

export function ProviderName({ preset }: { preset: ProviderPreset }) {
  const t = useUiText();
  return preset === "custom" ? t("Custom OIDC") : providerGuides[preset].name;
}
