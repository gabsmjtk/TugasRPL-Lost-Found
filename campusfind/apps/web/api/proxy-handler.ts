import type { ServerResponse } from 'http';
import {
  handleProxyRequest,
  proxyBodyParserConfig,
  type ProxyRequest,
} from './_preview-proxy.js';

export const config = proxyBodyParserConfig;

export default async function handler(req: ProxyRequest, res: ServerResponse): Promise<void> {
  return handleProxyRequest(req, res);
}
