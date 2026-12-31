/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface CardViewAlertProps {
  name?: string
  returning?: boolean
  device?: string
  browser?: string
  location?: string
  time?: string
  source?: string
}

const Row = ({ label, value }: { label: string; value?: string }) =>
  value ? (
    <Text style={row}>
      <span style={rowLabel}>{label}: </span>
      <span style={rowValue}>{value}</span>
    </Text>
  ) : null

const CardViewAlertEmail = ({ name, returning, device, browser, location, time, source }: CardViewAlertProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{returning ? 'A returning visitor looked at your card again.' : 'Someone just looked at your card.'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>
          <span style={brandBold}>guzzl</span>
          <span style={brandDot}>.pro</span>
        </Text>
        <Heading style={h1}>{returning ? 'A returning visitor viewed your card' : 'Someone viewed your card'}</Heading>
        <Text style={text}>
          {name ? `Hey ${name}, ` : 'Hey, '}
          {returning
            ? 'someone who has seen your card before just came back. They may be ready to reach out.'
            : 'someone just visited your card.'}
        </Text>
        <Section style={box}>
          <Row label="Device" value={device} />
          <Row label="Browser" value={browser} />
          <Row label="Location" value={location} />
          <Row label="Time" value={time} />
          <Row label="Source" value={source} />
        </Section>
        <Button style={button} href="https://guzzl.pro/app/viewers">See all visitors</Button>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: CardViewAlertEmail,
  subject: (data: Record<string, any>) =>
    data?.returning ? 'They are back: a returning visitor viewed your card' : 'Someone just viewed your card',
  displayName: 'Card view alert',
  previewData: {
    name: 'Mike',
    returning: false,
    device: 'Mobile · iOS',
    browser: 'Safari',
    location: 'Thunder Bay, Ontario, Canada',
    time: '12/31/2026, 2:15:00 PM UTC',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', 'DM Sans', Arial, sans-serif" }
const container = { padding: '40px 32px' }
const brand = { fontSize: '24px', fontWeight: '400' as const, margin: '0 0 32px' }
const brandBold = { fontWeight: '800' as const, color: 'hsl(230, 76%, 55%)' }
const brandDot = { color: 'hsl(222, 47%, 11%)' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(222, 47%, 11%)', margin: '0 0 16px' }
const text = { fontSize: '15px', color: 'hsl(220, 9%, 36%)', lineHeight: '1.6', margin: '0 0 20px' }
const box = { backgroundColor: '#f9fafb', borderRadius: '8px', padding: '12px 16px', margin: '0 0 24px' }
const row = { fontSize: '13px', margin: '6px 0', lineHeight: '1.5' }
const rowLabel = { color: '#6b7280' }
const rowValue = { color: '#111827', fontWeight: '600' as const }
const button = {
  backgroundColor: 'hsl(230, 76%, 55%)',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '10px',
  padding: '14px 28px',
  textDecoration: 'none',
}
