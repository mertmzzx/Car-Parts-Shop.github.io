import api from "./http";

/** GET /api/payments/config -> { stripeEnabled: boolean, publishableKey: string | null } */
export async function getPaymentConfig() {
  const { data } = await api.get("/api/payments/config");
  return {
    stripeEnabled: Boolean(data?.stripeEnabled ?? data?.StripeEnabled),
    publishableKey: data?.publishableKey ?? data?.PublishableKey ?? null,
  };
}

/** POST /api/payments/create-checkout-session -> { sessionId, url } */
export async function createCheckoutSession({ orderId, successUrl, cancelUrl }) {
  const { data } = await api.post("/api/payments/create-checkout-session", {
    orderId,
    successUrl,
    cancelUrl,
  });
  return {
    sessionId: data?.sessionId ?? data?.SessionId ?? null,
    url: data?.url ?? data?.Url ?? null,
  };
}
