import { Redirect, useLocalSearchParams } from "expo-router";

/** Receives the verified HTTPS Android App Link and forwards its token
 * to the existing invitation flow. */
export default function InviteLinkScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  if (typeof token === "string" && token.length > 0) {
    return <Redirect href={{ pathname: "/join", params: { token } }} />;
  }
  return <Redirect href="/register" />;
}
