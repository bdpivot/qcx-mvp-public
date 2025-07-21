interface SignwellConfig {
  apiKey: string;
  baseUrl?: string;
}

interface SignwellDocument {
  name: string;
  content: string; // Base64 encoded PDF content
  fields: SignwellField[];
}

interface SignwellField {
  type: 'signature' | 'initial' | 'text' | 'date';
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
  required: boolean;
  recipient?: string;
}

interface SignwellRecipient {
  name: string;
  email: string;
  role: 'signer' | 'viewer';
  order?: number;
}

interface SignwellRequest {
  name: string;
  message?: string;
  documents: SignwellDocument[];
  recipients: SignwellRecipient[];
  options?: {
    redirect_url?: string;
    webhook_url?: string;
    test_mode?: boolean;
  };
}

interface SignwellResponse {
  id: string;
  status: 'draft' | 'sent' | 'completed' | 'cancelled';
  signing_url: string;
  download_url?: string;
  created_at: string;
  completed_at?: string;
}

class SignwellAPI {
  private config: SignwellConfig;
  private baseUrl: string;

  constructor(config: SignwellConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl || 'https://api.signwell.com/api/v1';
  }

  async createSigningRequest(request: SignwellRequest): Promise<SignwellResponse> {
    const response = await fetch(`${this.baseUrl}/signature_requests`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Signwell API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async getSigningRequest(requestId: string): Promise<SignwellResponse> {
    const response = await fetch(`${this.baseUrl}/signature_requests/${requestId}`, {
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Signwell API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async downloadDocument(requestId: string): Promise<Blob> {
    const response = await fetch(`${this.baseUrl}/signature_requests/${requestId}/download`, {
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Signwell API error: ${response.status} ${response.statusText}`);
    }

    return response.blob();
  }

  // Helper method to create quote signing fields
  static createQuoteSigningFields(): SignwellField[] {
    return [
      {
        type: 'signature',
        x: 100,
        y: 700,
        width: 200,
        height: 50,
        page: 1,
        required: true,
        recipient: 'client'
      },
      {
        type: 'initial',
        x: 450,
        y: 700,
        width: 50,
        height: 30,
        page: 1,
        required: true,
        recipient: 'client'
      },
      {
        type: 'date',
        x: 320,
        y: 700,
        width: 100,
        height: 30,
        page: 1,
        required: true,
        recipient: 'client'
      },
      {
        type: 'text',
        x: 100,
        y: 650,
        width: 200,
        height: 20,
        page: 1,
        required: true,
        recipient: 'client'
      }
    ];
  }
}

export { SignwellAPI };
export type { SignwellConfig, SignwellDocument, SignwellField, SignwellRecipient, SignwellRequest, SignwellResponse };