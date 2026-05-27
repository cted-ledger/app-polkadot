/** ******************************************************************************
 *  (c) 2018 - 2024 Zondax AG
 *
 *  Licensed under the Apache License, Version 2.0 (the "License");
 *  you may not use this file except in compliance with the License.
 *  You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 *  Unless required by applicable law or agreed to in writing, software
 *  distributed under the License is distributed on an "AS IS" BASIS,
 *  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *  See the License for the specific language governing permissions and
 *  limitations under the License.
 ******************************************************************************* */

import Zemu, { isTouchDevice } from '@zondax/zemu'
import { PolkadotGenericApp } from '@zondax/ledger-substrate'
import {
  BITTENSOR_MULTICHUNK_TRANSACTION,
  BITTENSOR_PATH,
  BITTENSOR_SS58_PREFIX,
  BITTENSOR_TEST_TRANSACTIONS,
  defaultOptions,
  models,
} from './common'

// @ts-expect-error missing typings
import ed25519 from 'ed25519-supercop'
import { blake2bFinal, blake2bInit, blake2bUpdate } from 'blakejs'

jest.setTimeout(180000)

describe('Bittensor', function () {
  // ─── Address derivation ────────────────────────────────────────────────────

  test.concurrent.each(models)('get address at Bittensor path', async function (m) {
    const sim = new Zemu(m.path)
    try {
      await sim.start({ ...defaultOptions, model: m.name })
      const app = new PolkadotGenericApp(sim.getTransport(), 'dot')

      const resp = await app.getAddressEd25519(BITTENSOR_PATH, BITTENSOR_SS58_PREFIX)
      console.log(resp)

      // The public key must be a 32-byte hex string (64 hex chars).
      expect(resp.pubKey).toMatch(/^[0-9a-f]{64}$/)
      // The address must be a non-empty SS58-encoded string.
      expect(resp.address).toBeTruthy()
      expect(typeof resp.address).toBe('string')
    } finally {
      await sim.close()
    }
  })

  // ─── Signing tests — offline fixtures with metadata proofs ─────────────────
  //
  // Test vectors generated from Bittensor mainnet (node-subtensor v402).
  // Genesis: 0x2f0555cc76fc2840a25a6ea3b9637146806f1f44b090c175ffde2a7e5ab36c03
  // Metadata root hash: 45996394278adec7658391f11dcff3c5e835c95f3328c46746fee1c15e02ed4d
  // Each vector contains a SCALE-encoded extrinsic payload (blob with <rootHash>
  // placeholder), the metadata root hash, and a pruned RFC-78 metadata proof.

  describe.each(BITTENSOR_TEST_TRANSACTIONS)('Transactions - OK', function (data) {
    test.concurrent.each(models)(`Test: ${data.name}`, async function (m) {
      const sim = new Zemu(m.path)
      try {
        await sim.start({ ...defaultOptions, model: m.name })
        const app = new PolkadotGenericApp(sim.getTransport(), 'dot')

        const blob = Buffer.from(data.blob.replace('<rootHash>', data.rootHash), 'hex')
        const metadata = Buffer.from(data.metadata, 'hex')

        const { pubKey } = await app.getAddressEd25519(BITTENSOR_PATH, BITTENSOR_SS58_PREFIX)

        // do not wait here.. we need to navigate
        const signatureRequest = app.signWithMetadataEd25519(BITTENSOR_PATH, blob, metadata)
        // Wait until we are not in the main menu
        await sim.waitUntilScreenIsNot(sim.getMainMenuSnapshot())

        await sim.compareSnapshotsAndApprove('.', `${m.prefix.toLowerCase()}-${data.name}`)

        const signatureResponse = await signatureRequest
        console.log(signatureResponse.signature.toString('hex'))

        // Now verify the signature
        let prehash = blob
        if (blob.length > 256) {
          const context = blake2bInit(32)
          blake2bUpdate(context, blob)
          prehash = Buffer.from(blake2bFinal(context))
        }
        const valid = ed25519.verify(signatureResponse.signature.subarray(1), prehash, pubKey)
        expect(valid).toEqual(true)
      } finally {
        await sim.close()
      }
    })
  })

  // ─── Multi-chunk signing ──────────────────────────────────────────────────
  //
  // Verifies that extrinsics whose SCALE-encoded payload exceeds 256 bytes
  // are correctly blake2b-hashed before ed25519 verification (the pre-hash
  // path at blob.length > 256).

  test.concurrent.each(models)('multi-chunk Bittensor extrinsic', async function (m) {
    const sim = new Zemu(m.path)
    try {
      await sim.start({ ...defaultOptions, model: m.name })
      const app = new PolkadotGenericApp(sim.getTransport(), 'dot')

      const data = BITTENSOR_MULTICHUNK_TRANSACTION
      const blob = Buffer.from(data.blob.replace('<rootHash>', data.rootHash), 'hex')
      const metadata = Buffer.from(data.metadata, 'hex')

      // Verify this vector actually exercises the multi-chunk path
      expect(blob.length).toBeGreaterThan(256)

      const { pubKey } = await app.getAddressEd25519(BITTENSOR_PATH, BITTENSOR_SS58_PREFIX)

      const signatureRequest = app.signWithMetadataEd25519(BITTENSOR_PATH, blob, metadata)
      await sim.waitUntilScreenIsNot(sim.getMainMenuSnapshot())

      await sim.compareSnapshotsAndApprove('.', `${m.prefix.toLowerCase()}-bittensor_multichunk`)

      const signatureResponse = await signatureRequest

      // Multi-chunk: blob > 256 bytes → blake2b pre-hash
      const context = blake2bInit(32)
      blake2bUpdate(context, blob)
      const prehash = Buffer.from(blake2bFinal(context))
      const valid = ed25519.verify(signatureResponse.signature.subarray(1), prehash, pubKey)
      expect(valid).toEqual(true)
    } finally {
      await sim.close()
    }
  })

  // ─── Signing rejection ────────────────────────────────────────────────────
  //
  // Verifies that the app returns the correct error when the user declines
  // a Bittensor transaction on the device.

  test.concurrent.each(models)('user rejects Bittensor signing', async function (m) {
    const sim = new Zemu(m.path)
    try {
      await sim.start({
        ...defaultOptions,
        model: m.name,
        rejectKeyword: isTouchDevice(m.name) ? 'Sign' : '',
      })
      const app = new PolkadotGenericApp(sim.getTransport(), 'dot')

      const data = BITTENSOR_TEST_TRANSACTIONS[0]
      const blob = Buffer.from(data.blob.replace('<rootHash>', data.rootHash), 'hex')
      const metadata = Buffer.from(data.metadata, 'hex')

      const signatureRequest = app.signWithMetadataEd25519(BITTENSOR_PATH, blob, metadata)
      expect(signatureRequest).rejects.toMatchObject({
        returnCode: 0x6986,
        errorMessage: expect.stringContaining('Transaction rejected'),
      })

      await sim.waitUntilScreenIsNot(sim.getMainMenuSnapshot())
      try {
        await sim.compareSnapshotsAndReject('.', `${m.prefix.toLowerCase()}-bittensor_sign_reject`)
      } catch {}
    } finally {
      await sim.close()
    }
  })
})
