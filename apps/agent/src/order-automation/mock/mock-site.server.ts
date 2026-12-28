import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';

const SITE_A_FILE = 'site-a-orders.xlsx';
const SITE_B_FILE = 'site-b-orders.csv';

@Injectable()
export class MockSiteServer implements OnModuleInit, OnModuleDestroy {
  private server = createServer((request, response) => {
    void this.handle(request, response);
  });
  private port = 0;

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  async onModuleInit(): Promise<void> {
    await this.start();
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }

  async start(): Promise<void> {
    if (this.port !== 0) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(0, '127.0.0.1', () => {
        const address = this.server.address() as AddressInfo;
        this.port = address.port;
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    if (this.port === 0) {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      this.server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        this.port = 0;
        resolve();
      });
    });
  }

  private async handle(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const url = new URL(request.url ?? '/', this.baseUrl);
    const cookies = parseCookies(request.headers.cookie);

    if (request.method === 'GET' && url.pathname === '/site-a') {
      this.html(response, renderLoginPage('SITE_A', '거래처 A', '/site-a/login'));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/site-a/login') {
      const body = await readBody(request);
      if (body.username === 'demo' && body.password === 'demo-a') {
        response.writeHead(302, {
          Location: '/site-a/orders',
          'Set-Cookie': 'site_a_session=ok; Path=/',
        });
        response.end();
        return;
      }

      this.html(
        response,
        renderLoginPage('SITE_A', '거래처 A', '/site-a/login', '로그인에 실패했습니다.'),
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/site-a/orders') {
      if (cookies.site_a_session !== 'ok') {
        this.redirect(response, '/site-a');
        return;
      }

      this.html(response, renderSiteAOrdersPage());
      return;
    }

    if (request.method === 'GET' && url.pathname === '/site-a/orders.xlsx') {
      if (cookies.site_a_session !== 'ok') {
        response.writeHead(401).end('unauthorized');
        return;
      }

      this.download(
        response,
        SITE_A_FILE,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'site-a-order-excel',
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/site-b') {
      this.html(response, renderLoginPage('SITE_B', '거래처 B', '/site-b/login'));
      return;
    }

    if (request.method === 'POST' && url.pathname === '/site-b/login') {
      const body = await readBody(request);
      if (body.username === 'demo' && body.password === 'demo-b') {
        response.writeHead(302, {
          Location: '/site-b/purchase-orders',
          'Set-Cookie': 'site_b_session=ok; Path=/',
        });
        response.end();
        return;
      }

      this.html(
        response,
        renderLoginPage('SITE_B', '거래처 B', '/site-b/login', '로그인에 실패했습니다.'),
      );
      return;
    }

    if (request.method === 'GET' && url.pathname === '/site-b/purchase-orders') {
      if (cookies.site_b_session !== 'ok') {
        this.redirect(response, '/site-b');
        return;
      }

      this.html(response, renderSiteBOrdersPage());
      return;
    }

    if (request.method === 'GET' && url.pathname === '/site-b/orders.csv') {
      if (cookies.site_b_session !== 'ok') {
        response.writeHead(401).end('unauthorized');
        return;
      }

      this.download(
        response,
        SITE_B_FILE,
        'text/csv; charset=utf-8',
        'orderId,item,quantity\nB-1001,부품,10\n',
      );
      return;
    }

    response.writeHead(404).end('not found');
  }

  private html(response: ServerResponse, body: string): void {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(body);
  }

  private redirect(response: ServerResponse, location: string): void {
    response.writeHead(302, { Location: location });
    response.end();
  }

  private download(
    response: ServerResponse,
    fileName: string,
    contentType: string,
    body: string,
  ): void {
    response.writeHead(200, {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${fileName}"`,
    });
    response.end(body);
  }
}

function renderLoginPage(
  siteCode: string,
  title: string,
  action: string,
  error?: string,
): string {
  return `<!doctype html>
<html lang="ko">
  <body>
    <h1>${title} 로그인</h1>
    <p>${siteCode}</p>
    <form method="post" action="${action}">
      <input id="username" name="username" />
      <input id="password" name="password" type="password" />
      <button id="login-button" type="submit">로그인</button>
    </form>
    ${error ? `<p id="login-error">${error}</p>` : ''}
  </body>
</html>`;
}

function renderSiteAOrdersPage(): string {
  return `<!doctype html>
<html lang="ko">
  <body>
    <h1>주문내역</h1>
    <label>시작일 <input id="date-from" type="date" /></label>
    <label>종료일 <input id="date-to" type="date" /></label>
    <button id="search-button" type="button">조회</button>
    <a id="download-excel" href="/site-a/orders.xlsx" hidden>엑셀 다운로드</a>
    <script>
      document.getElementById('search-button').addEventListener('click', () => {
        document.getElementById('download-excel').hidden = false;
      });
    </script>
  </body>
</html>`;
}

function renderSiteBOrdersPage(): string {
  return `<!doctype html>
<html lang="ko">
  <body>
    <h1>발주관리</h1>
    <button id="search-button" type="button">주문현황 조회</button>
    <a id="download-csv" href="/site-b/orders.csv" hidden>CSV 다운로드</a>
    <script>
      document.getElementById('search-button').addEventListener('click', () => {
        document.getElementById('download-csv').hidden = false;
      });
    </script>
  </body>
</html>`;
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) {
    return {};
  }

  return Object.fromEntries(
    header.split(';').map((part) => {
      const [key, ...rest] = part.trim().split('=');
      return [key, rest.join('=')];
    }),
  );
}

async function readBody(
  request: IncomingMessage,
): Promise<Record<string, string>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return Object.fromEntries(new URLSearchParams(raw));
}
