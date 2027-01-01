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
  Section,
  Text,
  Hr,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { ProLogo } from './pro-logo.tsx'

const SITE_NAME = 'guzzl.pro'

interface BookingConfirmationProps {
  /** The pro's logo, chosen on the server. */
  proLogoUrl?: string
  /** The backing the logo reads on, chosen on the server. */
  proLogoPlate?: string
  customerName?: string
  serviceName?: string
  date?: string
  time?: string
  providerName?: string
  handle?: string
  /** Link that proves this request came from the person at this address. */
  confirmUrl?: string
}

const BookingConfirmationEmail = ({
  customerName,
  serviceName,
  date,
  time,
  providerName,
  handle,
  confirmUrl, proLogoUrl, proLogoPlate
}: BookingConfirmationProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      We got your booking request{serviceName ? ` for ${serviceName}` : ''}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <ProLogo url={proLogoUrl} plate={proLogoPlate} name={providerName} />
        <Text style={brand}>
          <span style={brandBold}>guzzl</span>
          <span style={brandDot}>.pro</span>
        </Text>
        <Heading style={h1}>
          {customerName ? `${customerName}, we` : 'We'} got your booking request
        </Heading>
        <Text style={text}>
          {providerName || 'The provider'} will confirm your time. You'll get another email when they do.
        </Text>
        <Section style={detailsBox}>
          {serviceName && (
            <Text style={detailRow}>
              <span style={detailLabel}>Service</span>
              <span style={detailValue}>{serviceName}</span>
            </Text>
          )}
          {date && (
            <Text style={detailRow}>
              <span style={detailLabel}>Date</span>
              <span style={detailValue}>{date}</span>
            </Text>
          )}
          {time && (
            <Text style={detailRow}>
              <span style={detailLabel}>Time</span>
              <span style={detailValue}>{time}</span>
            </Text>
          )}
          {providerName && (
            <Text style={detailRow}>
              <span style={detailLabel}>With</span>
              <span style={detailValue}>{providerName}</span>
            </Text>
          )}
        </Section>
        {confirmUrl ? (
          <>
            <Button style={button} href={confirmUrl}>
              Yes, this was me →
            </Button>
            <Text style={confirmNote}>
              One tap tells {providerName || 'the provider'} this request really came from you. Your
              booking request stands either way. Didn't ask for this? Just ignore this email.
            </Text>
            {handle && (
              <Text style={confirmNote}>
                <Link href={`https://guzzl.pro/${handle}`} style={findProLink}>
                  View business card
                </Link>
              </Text>
            )}
          </>
        ) : handle && (
          <Button
            style={button}
            href={`https://guzzl.pro/${handle}`}
          >
            View Business Card →
          </Button>
        )}
        <Hr style={hr} />
        <Text style={footer}>
          This email was sent by {SITE_NAME} on behalf of {providerName || 'a service professional'}.
        </Text>
        <Text style={footer}>
          Need another pro?{' '}
          <Link href="https://guzzl.pro/discover" style={findProLink}>
            Find one on guzzl.pro
          </Link>
        </Text>
        <Section style={ctaBanner}>
          <Text style={ctaText}>Are you a service professional?</Text>
          <Button style={ctaButton} href="https://guzzl.pro/onboarding">
            Get Your Free guzzl.pro Business Card →
          </Button>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: BookingConfirmationEmail,
  subject: (data: Record<string, any>) =>
    data?.serviceName
      ? `Booking request received: ${data.serviceName}`
      : 'Booking request received',
  displayName: 'Booking confirmation',
  previewData: {
    customerName: 'Jane',
    serviceName: 'Deep Cleaning',
    date: 'Saturday, March 22, 2026',
    time: '10:00 AM – 11:30 AM',
    providerName: 'Mike\'s Cleaning Co.',
    handle: 'mike-cleaning',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Inter', 'DM Sans', Arial, sans-serif",
}
const container = { padding: '40px 32px' }
const brand = {
  fontSize: '24px',
  fontWeight: '400' as const,
  margin: '0 0 32px',
}
const brandBold = {
  fontWeight: '800' as const,
  color: 'hsl(230, 76%, 55%)',
}
const brandDot = {
  color: 'hsl(222, 47%, 11%)',
}
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: 'hsl(222, 47%, 11%)',
  margin: '0 0 16px',
}
const text = {
  fontSize: '15px',
  color: 'hsl(220, 9%, 46%)',
  lineHeight: '1.6',
  margin: '0 0 20px',
}
const detailsBox = {
  backgroundColor: '#f8f9fb',
  borderRadius: '10px',
  padding: '20px 24px',
  margin: '0 0 24px',
}
const detailRow = {
  fontSize: '14px',
  color: 'hsl(222, 47%, 11%)',
  margin: '0 0 8px',
  lineHeight: '1.5',
}
const detailLabel = {
  color: 'hsl(220, 9%, 46%)',
  display: 'inline-block' as const,
  width: '80px',
}
const detailValue = {
  fontWeight: '600' as const,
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
const confirmNote = {
  fontSize: '13px',
  color: 'hsl(220, 9%, 46%)',
  lineHeight: '1.6',
  margin: '16px 0 0',
}
const hr = {
  borderColor: '#eaeaea',
  margin: '32px 0',
}
const footer = {
  fontSize: '12px',
  color: '#999999',
  lineHeight: '1.5',
}
const ctaBanner = {
  backgroundColor: '#f0f2ff',
  borderRadius: '10px',
  padding: '20px 24px',
  textAlign: 'center' as const,
  margin: '24px 0 0',
}
const ctaText = {
  fontSize: '14px',
  color: 'hsl(222, 47%, 11%)',
  fontWeight: '600' as const,
  margin: '0 0 12px',
}
const ctaButton = {
  backgroundColor: 'hsl(230, 76%, 55%)',
  color: '#ffffff',
  fontSize: '13px',
  fontWeight: '600' as const,
  borderRadius: '8px',
  padding: '10px 20px',
  textDecoration: 'none',
}
const findProLink = { color: 'hsl(230, 76%, 55%)', textDecoration: 'underline' }
