/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props { planName?: string; dashboardUrl?: string }
const PlanActivatedEmail = ({ planName, dashboardUrl }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{`Your ${planName || 'new'} plan is on.`}</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: "'Inter', Arial, sans-serif" }}>
      <Container style={{ padding: '32px', maxWidth: '520px' }}>
        <Heading style={{ color: 'hsl(217, 91%, 60%)', fontSize: '22px' }}>Your {planName || 'new'} plan is on.</Heading>
        <Text>Thanks for subscribing to guzzl.pro. Everything in your plan is ready to use now.</Text>
        <Button href={dashboardUrl || 'https://guzzl.pro/app'} style={{ backgroundColor: 'hsl(217, 91%, 60%)', color: '#ffffff', padding: '12px 20px', borderRadius: '6px' }}>
          Open your dashboard
        </Button>
      </Container>
    </Body>
  </Html>
)
export const template = {
  component: PlanActivatedEmail,
  subject: (d: Record<string, any>) => `Your ${d.planName || 'new'} plan is on.`,
  displayName: 'Plan activated (to customer)',
  previewData: { planName: 'Pro', dashboardUrl: 'https://guzzl.pro/app' },
} satisfies TemplateEntry
