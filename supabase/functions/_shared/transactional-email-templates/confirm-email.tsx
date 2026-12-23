/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text, Hr } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'guzzl.pro'

interface ConfirmEmailProps {
  name?: string
  confirmUrl?: string
  validHours?: number
}

const ConfirmEmail = ({ name, confirmUrl = 'https://guzzl.pro', validHours = 48 }: ConfirmEmailProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Confirm your email to appear in the {SITE_NAME} marketplace</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>
          <span style={brandBold}>guzzl</span>
          <span style={brandDot}>.pro</span>
        </Text>
        <Heading style={h1}>{name ? `${name}, confirm your email` : 'Confirm your email'}</Heading>
        <Text style={text}>
          This email is from {SITE_NAME}. You used this address to make your card. Tap the button so we know it's
          yours. Once it's confirmed, your card shows up in the {SITE_NAME} marketplace and you can send estimates
          and invoices to customers.
        </Text>
        <Button style={button} href={confirmUrl}>
          Confirm my email
        </Button>
        <Text style={small}>
          Button not working? Copy this link into your browser:<br />
          <Link href={confirmUrl} style={link}>{confirmUrl}</Link>
        </Text>
        <Text style={small}>This link works once and lasts {validHours} hours.</Text>
        <Hr style={hr} />
        <Text style={footer}>
          Didn't sign up for {SITE_NAME}? Ignore this email and nothing will happen. Questions? Just reply.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ConfirmEmail,
  subject: `Confirm your email for ${SITE_NAME}`,
  displayName: 'Confirm your email',
  previewData: {
    name: 'Jane',
    confirmUrl: 'https://guzzl.pro/confirm-email?token=example',
    validHours: 48,
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', 'DM Sans', Arial, sans-serif" }
const container = { padding: '40px 32px' }
const brand = { fontSize: '24px', fontWeight: '400' as const, margin: '0 0 32px' }
const brandBold = { fontWeight: '800' as const, color: 'hsl(230, 76%, 55%)' }
const brandDot = { color: 'hsl(222, 47%, 11%)' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(222, 47%, 11%)', margin: '0 0 16px' }
const text = { fontSize: '15px', color: 'hsl(220, 9%, 46%)', lineHeight: '1.6', margin: '0 0 24px' }
const small = { fontSize: '13px', color: 'hsl(220, 9%, 46%)', lineHeight: '1.6', margin: '20px 0 0', wordBreak: 'break-all' as const }
const link = { color: 'hsl(230, 76%, 55%)' }
const button = {
  backgroundColor: 'hsl(230, 76%, 55%)', color: '#ffffff', fontSize: '15px', fontWeight: '600' as const,
  borderRadius: '10px', padding: '14px 28px', textDecoration: 'none',
}
const hr = { borderColor: '#eaeaea', margin: '32px 0' }
const footer = { fontSize: '12px', color: '#999999', lineHeight: '1.5' }
