/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Img } from 'npm:@react-email/components@0.0.22'

/**
 * The pro's logo at the top of an email sent on their behalf. The picture and the backing it reads on
 * are chosen on the server (send-managed.ts), never taken from a request. A logo that reads on the
 * email's white is drawn straight on it; a pale logo with no dark copy gets a small dark backing.
 * Nothing is drawn when the pro has no logo.
 */
export const ProLogo = ({ url, name, plate }: { url?: string | null; name?: string | null; plate?: string | null }) => {
  if (!url) return null
  const img = <Img src={url} alt={name ? `${name} logo` : 'Logo'} height="48" style={{ display: 'block', height: '48px', width: 'auto', maxWidth: '200px', border: '0' }} />
  const dark = typeof plate === 'string' && /^#[0-9a-f]{6}$/i.test(plate) && plate.toLowerCase() !== '#ffffff'
  return dark
    ? <div style={{ display: 'inline-block', backgroundColor: plate as string, padding: '10px 14px', borderRadius: '10px', margin: '0 0 16px', lineHeight: '0' }}>{img}</div>
    : <div style={{ margin: '0 0 16px', lineHeight: '0' }}>{img}</div>
}
