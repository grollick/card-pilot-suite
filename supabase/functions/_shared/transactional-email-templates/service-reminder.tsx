/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text, Hr } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { ProLogo } from './pro-logo.tsx'

// A service reminder the customer asked for: they ticked "Send me reminders from {business}" on one
// of the pro's forms. One customer, their own past job, one Book button. No offers, no adverts.
// The unsubscribe footer is added by the mail service to every copy.

interface ServiceReminderProps {
  proLogoUrl?: string
  proLogoPlate?: string
  providerName?: string
  serviceName?: string
  /** The pro's own wording, with the placeholders already filled in. */
  message?: string
  /** The pro's booking page with this service picked. */
  bookUrl?: string
  /** How the customer can reach the business. */
  contactLine?: string
}

const ServiceReminderEmail = ({ providerName, serviceName, message, bookUrl, contactLine, proLogoUrl, proLogoPlate }: ServiceReminderProps) => {
  const business = providerName || 'your service provider'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{serviceName ? `Time for your next ${serviceName}?` : `A reminder from ${business}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <ProLogo url={proLogoUrl} plate={proLogoPlate} name={providerName} />
          <Heading style={h1}>A reminder from {business}</Heading>
          <Text style={text}>{message || `It's been a while since your last visit with ${business}.`}</Text>
          {bookUrl && <Button style={button} href={bookUrl}>Book a time</Button>}
          <Hr style={hr} />
          <Text style={footer}>
            You're getting this because you asked {business} to send you reminders.
            {contactLine ? ` ${business}: ${contactLine}.` : ''}
          </Text>
          <Text style={footer}>
            Powered by <Link href="https://guzzl.pro" style={footerLink}>guzzl.pro</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: ServiceReminderEmail,
  subject: (data: Record<string, any>) => (data?.providerName ? `A reminder from ${data.providerName}` : 'A reminder you asked for'),
  displayName: 'Service reminder',
  previewData: {
    providerName: "Example: Mike's Heating",
    serviceName: 'Furnace check',
    message: "Hi Sarah, it's been a year since your Furnace check with Mike's Heating. If you'd like to book the next one, here's the link.",
    bookUrl: 'https://guzzl.pro/book/example',
    contactLine: '555-0100, mike@example.com',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: "'Inter', 'DM Sans', Arial, sans-serif" }
const container = { padding: '40px 32px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: 'hsl(222, 47%, 11%)', margin: '0 0 16px' }
const text = { fontSize: '15px', color: 'hsl(220, 13%, 28%)', lineHeight: '1.6', margin: '0 0 24px', whiteSpace: 'pre-line' as const }
const button = { backgroundColor: 'hsl(230, 76%, 55%)', color: '#ffffff', fontSize: '15px', fontWeight: '600' as const, borderRadius: '10px', padding: '14px 28px', textDecoration: 'none' }
const hr = { borderColor: '#eaeaea', margin: '32px 0 16px' }
const footer = { fontSize: '12px', color: '#6b7280', lineHeight: '1.5', margin: '0 0 6px' }
const footerLink = { color: '#6b7280', textDecoration: 'underline' }
