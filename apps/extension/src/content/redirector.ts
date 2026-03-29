/**
 * @deprecated Import from ./lavaGateway for new code.
 * Thin compatibility layer for legacy imports.
 */
export {
  saveAndRedirect,
  getFreshPendingPrompt,
  getPendingPrompt,
  clearIntentPacket as clearPendingPrompt,
  saveIntentAndNavigate,
  pullTeleportPayload,
  type FreshPending,
  type LavaIntentPacketV1,
  type LavaTargetSite,
} from "./lavaGateway";
