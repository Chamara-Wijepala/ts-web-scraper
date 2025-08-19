import { URL } from 'url';
import { JSDOM } from 'jsdom';
import pLimit from 'p-limit';
import ConcurrentCrawler from './ConcurrentCrawler';

export function normalizeURL(url: string) {
	const myUrl = new URL(url);
	const newUrl = myUrl.hostname + myUrl.pathname;

	if (newUrl.charAt(newUrl.length - 1) === '/') return newUrl.slice(0, -1);
	return newUrl;
}

export function getURLsFromHTML(html: string, baseURL: string): string[] {
	const dom = new JSDOM(html);
	const urls: string[] = [];

	dom.window.document.querySelectorAll('a').forEach((a) => {
		a.href.includes('https://')
			? urls.push(a.href)
			: urls.push(baseURL + a.href);
	});

	return urls;
}

export async function getHTML(url: string) {
	try {
		const response = await fetch(url);

		if (response.status >= 400) {
			console.error('error: ' + response.status);
			return;
		}
		if (!response.headers.get('content-type')?.includes('text/html')) {
			console.error(
				'error: content-type ' +
					response.headers.get('content-type') +
					' is not equal to text/html'
			);
			return;
		}

		const html = await response.text();
		console.log(html);
		return html;
	} catch (error) {
		if (error instanceof Error) {
			console.error(error.message);
		}
	}
}

export async function crawlPage(
	baseURL: string,
	currentURL: string,
	pages: Record<string, number> = {}
) {
	console.log('on ' + currentURL);
	const { hostname: baseHostname } = new URL(baseURL);
	const { hostname: currentHostname } = new URL(currentURL);

	if (baseHostname !== currentHostname) {
		return pages;
	}

	const normalized = normalizeURL(currentURL);

	if (normalized in pages) {
		pages[normalized]++;
		return pages;
	} else {
		pages[normalized] = 1;
	}

	const html = await getHTML(currentURL);
	const urls = getURLsFromHTML(html!, baseURL);

	await Promise.all(
		urls.map(async (url) => {
			pages = await crawlPage(baseURL, url, pages);
		})
	);

	return pages;
}

export async function crawlSiteAsync(baseURL: string, maxConcurrency: number) {
	const crawler = new ConcurrentCrawler(baseURL, {}, pLimit(maxConcurrency));
	const pages = await crawler.crawl();
	return pages;
}
