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

interface InvoiceSentProps {
  /** The pro's logo, chosen on the server. */
  proLogoUrl?: string
  /** The backing the logo reads on, chosen on the server. */
  proLogoPlate?: string
  customerName?: string
  businessName?: string
  invoiceNumber?: string
  totalAmount?: string
  amountDue?: string
  dueDate?: string
  payUrl?: string
}

const InvoiceSentEmail = ({
  customerName,
  businessName,
  invoiceNumber,
  totalAmount,
  amountDue,
  dueDate,
  payUrl, proLogoUrl, proLogoPlate
}: InvoiceSentProps) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>
      {businessName ? `${businessName} sent you an invoice` : 'You have a new invoice'}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <ProLogo url={proLogoUrl} plate={proLogoPlate} name={providerName} />
        <Text style={brand}>
          <span style={brandBold}>guzzl</span>
          <span style={brandDot}>.pro</span>
        </Text>
        <Heading style={h1}>
          {customerName ? `Hi ${customerName},` : 'Hi,'} here is your invoice
        </Heading>
        <Text style={text}>
          {businessName ? `${businessName} sent you an invoice.` : 'You have a new invoice.'}{' '}
          The details are below.
        </Text>
        <Section style={detailsBox}>
          {businessName && (
            <Text style={detailRow}>
              <span style={detailLabel}>From</span>
              <span style={detailValue}>{businessName}</span>
            </Text>
          )}
          {invoiceNumber && (
            <Text style={detailRow}>
              <span style={detailLabel}>Invoice #</span>
              <span style={detailValue}>{invoiceNumber}</span>
            </Text>
          )}
          {totalAmount && (
            <Text style={detailRow}>
              <span style={detailLabel}>Total</span>
              <span style={detailValue}>{totalAmount}</span>
            </Text>
          )}
          {amountDue && (
            <Text style={detailRow}>
              <span style={detailLabel}>Still owing</span>
              <span style={detailValue}>{amountDue}</span>
            </Text>
          )}
          {dueDate && (
            <Text style={detailRow}>
              <span style={detailLabel}>Due</span>
              <span style={detailValue}>{dueDate}</span>
            </Text>
          )}
        </Section>
        {payUrl ? (
          <Button style={button} href={payUrl}>
            View and pay your invoice
          </Button>
        ) : (
          <Text style={text}>
            Please contact {businessName || 'the business'} directly about this invoice.
          </Text>
        )}
        <Hr style={hr} />
        <Text style={footer}>
          This invoice was sent through {SITE_NAME} for{' '}
          {businessName || 'a service professional'}. Questions about it? Contact them directly.
        </Text>
        <Text style={footer}>
          Need another pro?{' '}
          <Link href="https://guzzl.pro/discover" style={findProLink}>
            Find one on guzzl.pro
          </Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: InvoiceSentEmail,
  subject: (data: Record<string, any>) =>
    data?.invoiceNumber
      ? `Invoice ${data.invoiceNumber} from ${data?.businessName || SITE_NAME}`
      : `You have a new invoice from ${data?.businessName || SITE_NAME}`,
  displayName: 'Invoice sent to customer',
  previewData: {
    customerName: 'Sarah',
    businessName: "Mike's Plumbing",
    invoiceNumber: 'INV-0042',
    totalAmount: '$1,250.00',
    dueDate: 'January 4, 2027',
    payUrl: 'https://guzzl.pro/pay/00000000-0000-0000-0000-000000000000',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "'Inter', 'DM Sans', Arial, sans-serif",
}
const container = { padding: '40px 32px' }
const brand = { fontSize: '24px', fontWeight: '400' as const, margin: '0 0 32px' }
const brandBold = { fontWeight: '800' as const, color: 'hsl(230, 76%, 55%)' }
const brandDot = { color: 'hsl(222, 47%, 11%)' }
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
  width: '100px',
}
const detailValue = { fontWeight: '600' as const }
const button = {
  backgroundColor: 'hsl(230, 76%, 55%)',
  color: '#ffffff',
  fontSize: '15px',
  fontWeight: '600' as const,
  borderRadius: '10px',
  padding: '14px 28px',
  textDecoration: 'none',
}
const hr = { borderColor: '#eaeaea', margin: '32px 0' }
const footer = { fontSize: '12px', color: '#999999', lineHeight: '1.5' }
const findProLink = { color: 'hsl(230, 76%, 55%)', textDecoration: 'underline' }
