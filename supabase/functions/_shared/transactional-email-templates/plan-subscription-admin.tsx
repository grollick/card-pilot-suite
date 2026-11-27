/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props { accountName?: string; accountEmail?: string; planName?: string; price?: string; subscriptionId?: string; status?: string }
const PlanSubscriptionAdminEmail = ({ accountName, accountEmail, planName, price, subscriptionId, status }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`New ${planName || 'plan'} subscription (${status || 'pending'})`}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: "'Inter', Arial, sans-serif" }}>
      <Container style={{ padding: '32px', maxWidth: '520px' }}>
        <Heading style={{ color: 'hsl(217, 91%, 60%)', fontSize: '22px' }}>New {planName || 'plan'} subscription</Heading>
        <Text>Who: {accountName || 'Unknown'}{accountEmail ? ` (${accountEmail})` : ''}</Text>
        <Text>Plan: {planName} at {price} a month</Text>
        <Text>PayPal subscription: {subscriptionId}</Text>
        <Text>Status: {status === 'active' ? 'Active (PayPal confirmed it)' : 'Pending. Check it in PayPal, then confirm it in Admin.'}</Text>
        <Button href="https://guzzl.pro/app/admin" style={{ backgroundColor: 'hsl(217, 91%, 60%)', color: '#ffffff', padding: '12px 20px', borderRadius: '6px' }}>
          Open Admin
        </Button>
      </Container>
    </Body>
  </Html>
)
export const template = {
  component: PlanSubscriptionAdminEmail,
  subject: (d: Record<string, any>) => `New ${d.planName || 'plan'} subscription (${d.status || 'pending'})`,
  displayName: 'Plan subscription (to admins)',
  previewData: { accountName: 'Example Pro', accountEmail: 'example@example.com', planName: 'Pro', price: '$29', subscriptionId: 'I-EXAMPLE12345', status: 'pending' },
} satisfies TemplateEntry
