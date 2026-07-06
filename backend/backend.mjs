// This file runs inside the Bare thread (started by react-native-bare-kit's Worklet
// from app/index.tsx). It handles all P2P networking — Hyperswarm room join, message
// broadcast/receive — and never touches AI inference directly. It just moves bytes.
//
// Messages sent by the UI arrive here over RPC as { type, payload }.
// Everything received from peers gets forwarded back to the UI over RPC, tagged with
// which peer it came from.

import Hyperswarm from 'hyperswarm'
import crypto from 'bare-crypto'
import b4a from 'b4a'
import RPC from 'bare-rpc'
import {
  RPC_JOIN_ROOM,
  RPC_ROOM_JOINED,
  RPC_PEER_CONNECTED,
  RPC_PEER_LEFT,
  RPC_SEND_MESSAGE,
  RPC_MESSAGE_RECEIVED,
  RPC_LEAVE_ROOM
} from './rpc-commands.mjs'

const { IPC } = BareKit // injected by react-native-bare-kit's Worklet runtime

const swarm = new Hyperswarm()
const connections = new Set()

function topicFromRoomCode(roomCode) {
  // Deterministic 32-byte topic from a human-shareable room code, so anyone who types
  // the same code joins the same Hyperswarm topic. Fine for a hackathon; for anything
  // beyond a demo you'd want an invite-based pairing flow instead of a guessable code.
  return crypto.createHash('sha256').update(roomCode).digest()
}

let myPeerId = null

function broadcast(message) {
  const data = b4a.from(JSON.stringify(message))
  for (const conn of connections) conn.write(data)
}

swarm.on('connection', (conn, info) => {
  connections.add(conn)
  myPeerId = myPeerId || b4a.toString(swarm.keyPair.publicKey, 'hex').slice(0, 8)

  rpc.request(RPC_PEER_CONNECTED).send(
    JSON.stringify({ peerId: b4a.toString(info.publicKey, 'hex').slice(0, 8), peerCount: connections.size })
  )

  conn.on('data', (data) => {
    try {
      const message = JSON.parse(b4a.toString(data))
      rpc.request(RPC_MESSAGE_RECEIVED).send(
        JSON.stringify({ ...message, fromSelf: false })
      )
    } catch (err) {
      // Ignore malformed peer data rather than crashing the P2P thread.
    }
  })

  conn.on('close', () => {
    connections.delete(conn)
    rpc.request(RPC_PEER_LEFT).send(
      JSON.stringify({ peerId: b4a.toString(info.publicKey, 'hex').slice(0, 8), peerCount: connections.size })
    )
  })
})

const rpc = new RPC(IPC, (req) => {
  const data = req.data ? JSON.parse(b4a.toString(req.data)) : {}

  switch (req.command) {
    case RPC_JOIN_ROOM: {
      const topic = topicFromRoomCode(data.roomCode)
      swarm.join(topic, { client: true, server: true })
      swarm.flush().then(() => {
        req.reply(JSON.stringify({ roomCode: data.roomCode, peerId: myPeerId }))
      })
      break
    }

    case RPC_SEND_MESSAGE: {
      // Echo back to the sender's own UI immediately (fromSelf: true) so their message
      // shows up without waiting on a network round trip, then broadcast to peers.
      broadcast(data)
      req.reply(JSON.stringify({ ok: true }))
      break
    }

    case RPC_LEAVE_ROOM: {
      for (const conn of connections) conn.end()
      connections.clear()
      swarm.leaveAll?.()
      req.reply(JSON.stringify({ ok: true }))
      break
    }

    default:
      req.reply(JSON.stringify({ error: 'unknown command' }))
  }
})
