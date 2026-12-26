import type { FunctionArgs, FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'

type SignInOptions = FunctionReturnType<
  typeof api.auth.startPasskeySignIn
>['options']
type SignInResponse = FunctionArgs<
  typeof api.auth.finishPasskeySignIn
>['response']
type NewPasskeyResponse = FunctionArgs<
  typeof api.auth.finishAddPasskey
>['response']
type NewPasskey = Extract<
  FunctionReturnType<typeof api.passkeys.startAdding>,
  { status: 'ready' }
>

const ES256 = -7
const RS256 = -257

export const canUsePasskeys = () =>
  typeof PublicKeyCredential !== 'undefined' &&
  'parseRequestOptionsFromJSON' in PublicKeyCredential

export const wasCancelled = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'NotAllowedError' || error.name === 'AbortError')

export const isAlreadyHere = (error: unknown) =>
  error instanceof DOMException && error.name === 'InvalidStateError'

export async function pickPasskey(
  options: SignInOptions,
): Promise<SignInResponse> {
  const credential = (await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
      options as PublicKeyCredentialRequestOptionsJSON,
    ),
  })) as PublicKeyCredential
  const { id, rawId, response } =
    credential.toJSON() as AuthenticationResponseJSON
  const { clientDataJSON, authenticatorData, signature, userHandle } = response
  return {
    id,
    rawId,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON,
      authenticatorData,
      signature,
      ...(userHandle && { userHandle }),
    },
  }
}

export async function forgetPasskey(credentialId: string, rpId: string) {
  try {
    await PublicKeyCredential.signalUnknownCredential?.({ rpId, credentialId })
  } catch (error) {
    console.error(error)
  }
}

export async function makePasskey(
  { site, username, userHandle, challenge, existing }: NewPasskey,
  signal: AbortSignal,
): Promise<NewPasskeyResponse> {
  const credential = (await navigator.credentials.create({
    signal,
    publicKey: {
      rp: site,
      user: { id: userHandle, name: username, displayName: username },
      challenge,
      pubKeyCredParams: [ES256, RS256].map((alg) => ({
        alg,
        type: 'public-key',
      })),
      excludeCredentials: existing.map((id) => ({ id, type: 'public-key' })),
      authenticatorSelection: {
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'required',
      },
    },
  })) as PublicKeyCredential
  const { id, rawId, response } =
    credential.toJSON() as RegistrationResponseJSON
  const { clientDataJSON, attestationObject, transports } = response
  return {
    id,
    rawId,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON,
      attestationObject,
      ...(transports && { transports }),
    },
  }
}
