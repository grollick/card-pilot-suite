/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Hr, Html, Link, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { ProLogo } from './pro-logo.tsx'
import { htmlToReact, htmlToText } from './html-to-react.ts'

interface ProMessageProps {
  /** The pro's logo, chosen on the server. */
  proLogoUrl?: string
  /** The backing the logo reads on, chosen on the server. */
  proLogoPlate?: string
  /** Subject line, written by the sender. */
  subject?: string
  /** The message body as simple HTML; rebuilt as safe elements, never inserted raw. */
  html?: string
  /** Who the message is from, e.g. the pro's business name. */
  senderName?: string
}

// One message from a pro (or from guzzl.pro) to one person: a reply to a contact, a follow-up
// on their own request, a notice about their own account. Never a newsletter or a bulk send.
const ProMessageEmail = ({ html, senderName, proLogoUrl, proLogoPlate }: ProMessageProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{htmlToText(html) || (senderName ? `A message from ${senderName}` : 'You have a new message')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <ProLogo url={proLogoUrl} plate={proLogoPlate} name={senderName} />
        <Section style={bodyStyle}>{htmlToReact(html)}</Section>
        <Hr style={hr} />
        <Text style={footer}>
          {senderName ? `Sent by ${senderName} through ` : 'Sent through '}
          <Link href="https://guzzl.pro" style={footerLink}>guzzl.pro</Link>
        </Text>
        <Text style={footerSmall}>
          Need another pro?{' '}
          <Link href="https://guzzl.pro/marketplace" style={footerLink}>Find one on guzzl.pro</Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: ProMessageEmail,
  subject: (data: Record<string, any>) => {
    const subject = typeof data?.subject === 'string' ? data.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : ''
    return subject || (data?.senderName ? `A message from ${data.senderName}` : 'You have a new message')
  },
  displayName: 'Message from a pro',
  previewData: {
    subject: 'Your quote for the deck repair',
    html: '<p>Hi Sam,</p><p>Thanks for reaching out. I can come by Thursday morning to take a look.</p><p>Mike</p>',
    senderName: "Mike's Carpentry",
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', 'DM Sans', Arial, sans-serif" }
const container = { padding: '32px 24px', maxWidth: '600px' }
const bodyStyle = { color: '#374151', fontSize: '15px', lineHeight: '1.6' }
const hr = { borderColor: '#e5e7eb', margin: '32px 0 16px' }
const footer = { fontSize: '12px', color: '#6b7280', margin: '0', textAlign: 'center' as const }
const footerSmall = { fontSize: '11px', color: '#6b7280', margin: '4px 0 0', textAlign: 'center' as const }
const footerLink = { color: 'hsl(230, 76%, 55%)', textDecoration: 'none', fontWeight: '600' as const }
