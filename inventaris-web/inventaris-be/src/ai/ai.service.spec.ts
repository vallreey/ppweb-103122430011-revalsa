import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { AiService } from './ai.service.js';

describe('AiService', () => {
  const prisma = {
    product: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  };
  let service: AiService;
  const originalApiKey = process.env.GROQ_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AiService(prisma as never);
    process.env.GROQ_API_KEY = 'test-key';
    prisma.product.count.mockResolvedValue(0);
    prisma.product.findMany.mockResolvedValue([]);
  });

  afterAll(() => {
    if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalApiKey;
  });

  it('rejects an empty question without calling Groq', async () => {
    await expect(service.ask('   ')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('requires a Groq API key', async () => {
    delete process.env.GROQ_API_KEY;

    await expect(service.ask('Ada stok menipis?')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sends inventory context to Groq and returns the answer', async () => {
    prisma.product.count.mockResolvedValue(1);
    prisma.product.findMany.mockResolvedValue([
      {
        name: 'Pensil',
        sku: 'P-1',
        description: null,
        price: 2000,
        stock: 2,
        minStock: 5,
        category: { name: 'Alat tulis' },
      },
    ]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'Stok menipis.' } }] }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(service.ask('  Ada stok menipis?  ')).resolves.toEqual({
      answer: 'Stok menipis.',
    });

    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(requestBody.messages[1].content).toContain('"stokMenipis":true');
    expect(requestBody.messages[1].content).toContain('Ada stok menipis?');
  });
});