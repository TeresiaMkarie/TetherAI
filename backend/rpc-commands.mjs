// Shared command IDs between the React Native UI and the Bare thread.
// bare-rpc dispatches by numeric id, so both sides must agree on the same order.

export const RPC_JOIN_ROOM = 0      // UI -> Bare: { roomCode }
export const RPC_ROOM_JOINED = 1    // Bare -> UI: { roomCode, peerId }
export const RPC_PEER_CONNECTED = 2 // Bare -> UI: { peerId, peerCount }
export const RPC_PEER_LEFT = 3      // Bare -> UI: { peerId, peerCount }
export const RPC_SEND_MESSAGE = 4   // UI -> Bare: { type: 'chat'|'prediction'|'ai', payload }
export const RPC_MESSAGE_RECEIVED = 5 // Bare -> UI: { type, payload, fromSelf }
export const RPC_LEAVE_ROOM = 6     // UI -> Bare: {}
