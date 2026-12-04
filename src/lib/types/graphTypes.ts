export interface IncomingImage {
  filename: string
  contentType: string
  buffer: Buffer
  alt?: string
}

export interface GraphNotificationItem {
  subscriptionId?: string;
  clientState?: string;
  changeType?: string;
  resource?: string;
  resourceData?: {
    id?: string;
  };
}

export interface GraphNotificationPayload {
  value?: GraphNotificationItem[];
}

export interface GraphMessage {
  id: string
  subject?: string
  receivedDateTime?: string
  body?: {
    contentType?: 'text' | 'html'
    content?: string
  }
}

export interface GraphAttachment {
  '@odata.type'?: string
  id: string
  name?: string
  contentType?: string
  contentBytes?: string
  isInline?: boolean
}

export interface WebhookSubscription {
  id: string
  notificationUrl: string
  resource: string
  expirationDateTime?: string
  clientState?: string
}

// shape of the object returned by fetchEmailFromGraph()
export interface FetchedEmailResult {
  messageId: string;
  message: GraphMessage;
  imageAssetIds: string[];
}