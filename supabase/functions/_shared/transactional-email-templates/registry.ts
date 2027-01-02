/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'

export interface TemplateEntry {
  component: React.ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  to?: string
  displayName?: string
  previewData?: Record<string, any>
}

import { template as bookingConfirmation } from './booking-confirmation.tsx'
import { template as bookingConfirmed } from './booking-confirmed.tsx'
import { template as bookingCancelled } from './booking-cancelled.tsx'
import { template as welcome } from './welcome.tsx'
import { template as estimateSent } from './estimate-sent.tsx'
import { template as reviewRequest } from './review-request.tsx'
import { template as serviceReminder } from './service-reminder.tsx'
import { template as platformInvite } from './platform-invite.tsx'
import { template as newLead } from './new-lead.tsx'
import { template as leadReminder } from './lead-reminder.tsx'
import { template as estimateResponse } from './estimate-response.tsx'
import { template as invoicePaymentReported } from './invoice-payment-reported.tsx'
import { template as planSubscriptionAdmin } from './plan-subscription-admin.tsx'
import { template as planActivated } from './plan-activated.tsx'
import { template as invoiceSent } from './invoice-sent.tsx'
import { template as confirmEmail } from './confirm-email.tsx'
import { template as proMessage } from './pro-message.tsx'
import { template as cardViewAlert } from './card-view-alert.tsx'

export const TEMPLATES: Record<string, TemplateEntry> = {
  'booking-confirmation': bookingConfirmation,
  'booking-confirmed': bookingConfirmed,
  'booking-cancelled': bookingCancelled,
  'welcome': welcome,
  'estimate-sent': estimateSent,
  'review-request': reviewRequest,
  'service-reminder': serviceReminder,
  'platform-invite': platformInvite,
  'new-lead': newLead,
  'lead-reminder': leadReminder,
  'estimate-response': estimateResponse,
  'invoice-payment-reported': invoicePaymentReported,
  'plan-subscription-admin': planSubscriptionAdmin,
  'plan-activated': planActivated,
  'invoice-sent': invoiceSent,
  'confirm-email': confirmEmail,
  'pro-message': proMessage,
  'card-view-alert': cardViewAlert,
}
