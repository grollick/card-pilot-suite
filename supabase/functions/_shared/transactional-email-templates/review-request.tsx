/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
  Hr,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { ProLogo } from './pro-logo.tsx'

// One ask, the same for every customer of the pro: one button to the review page, where the
// public review links and the private message sit side by side. No rating step, no filtering.
// The unsubscribe footer is added by the mail service to every copy.

interface ReviewRequestProps {
  /** The pro's logo, chosen on the server. */
  proLogoUrl?: string
  /** The backing the logo reads on, chosen on the server. */
  proLogoPlate?: string
  customerName?: string
  providerName?: string
  /** The pro's own wording, with the placeholders already filled in. */
  message?: string
  /** The pro's review page on guzzl.pro. */
  reviewUrl?: string
  /** How the customer can reach the business. */
  contactLine?: string
  reminder?: boolean
}

const ReviewRequestEmail = ({
  customerName, providerName, message, reviewUrl, contactLine, reminder, proLogoUrl, proLogoPlate,
}: ReviewRequestProps) => {
  const business = providerName || 'your service provider'
  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>How did {business} do?</Preview>
      <Body style={main}>
        <Container style={container}>
          <ProLogo url={proLogoUrl} plate={proLogoPlate} name={providerName} />
          <Heading style={h1}>How did {business} do?</Heading>
          {reminder && <Text style={note}>A quick reminder, in case you missed it.</Text>}
          <Text style={text}>
            {message || `${customerName ? `Hi ${customerName}` : 'Hi'}, thanks for choosing ${business}. If you have a minute, a review would mean a lot to us.`}
          </Text>
          {reviewUrl && (
            <Button style={button} href={reviewUrl}>
              Leave a review
            </Button>
          )}
          <Text style={smallText}>
            Prefer to tell {business} something privately? You can do that on the same page.
          </Text>
          <Hr style={hr} />
          <Text style={footer}>
            You're getting this because {business} finished a job for you.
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
  component: ReviewRequestEmail,
  subject: (data: Record<string, any>) =>
    data?.providerName
      ? `${data?.reminder ? 'Reminder: how' : 'How'} did ${data.providerName} do?`
      : 'How did it go?',
  displayName: 'Review request',
  previewData: {
    customerName: 'Sarah',
    providerName: "Example: Mike's Cleaning Co.",
    message: "Hi Sarah, thanks for choosing Mike's Cleaning Co. If you have a minute, a review would mean a lot to us.",
    reviewUrl: 'https://guzzl.pro/review/example',
    contactLine: '555-0100, mike@example.com',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Inter', 'DM Sans', Arial, sans-serif",
}
const container = { padding: '40px 32px' }
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: 'hsl(222, 47%, 11%)',
  margin: '0 0 16px',
}
const text = {
  fontSize: '15px',
  color: 'hsl(220, 13%, 28%)',
  lineHeight: '1.6',
  margin: '0 0 24px',
  whiteSpace: 'pre-line' as const,
}
const note = {
  fontSize: '13px',
  color: 'hsl(220, 9%, 40%)',
  margin: '0 0 12px',
}
const smallText = {
  fontSize: '13px',
  color: 'hsl(220, 9%, 40%)',
  lineHeight: '1.5',
  margin: '20px 0 0',
}
const button = {
  backgroundColor: 'hsl(230, 76%, 55%)',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '10px',
  padding: '14px 28px',
  textDecoration: 'none',
}
const hr = {
  borderColor: '#eaeaea',
  margin: '32px 0 16px',
}
const footer = {
  fontSize: '12px',
  color: '#6b7280',
  lineHeight: '1.5',
  margin: '0 0 6px',
}
const footerLink = { color: '#6b7280', textDecoration: 'underline' }
