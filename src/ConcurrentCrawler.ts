import { LimitFunction } from 'p-limit';
import { normalizeURL, getURLsFromHTML } from './crawl';

class ConcurrentCrawler {
	baseURL: string;
	pages: Record<string, number>;
	limit: LimitFunction;

	constructor(
		baseURL: string,
		pages: Record<string, number>,
		limit: LimitFunction
	) {
		(this.baseURL = baseURL), (this.pages = pages), (this.limit = limit);
	}

	private addPageVisit(normalizedURL: string): boolean {
		if (normalizedURL in this.pages) {
			this.pages[normalizedURL]++;
			return false;
		}
		this.pages[normalizedURL] = 1;
		return true;
	}

	private async getHTML(currentURL: string) {
		return await this.limit(async () => {
			try {
				const response = await fetch(currentURL);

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
				return html;
			} catch (error) {
				if (error instanceof Error) {
					console.error(error.message);
				}
			}
		});
	}

	private async crawlPage(currentURL: string): Promise<void> {
		const { hostname: baseHostname } = new URL(this.baseURL);
		const normalized = normalizeURL(currentURL);

		// add page and return 'already visited' status. True if this is the first visit
		if (!this.addPageVisit(normalized)) return;

		console.log('crawling ' + currentURL);

		const html = await this.getHTML(currentURL);
		if (!html) return;
		const urls = getURLsFromHTML(html, this.baseURL);

		// filter urls leading to other sites and crawl the rest
		await Promise.all(
			urls
				.filter((url) => new URL(url).hostname === baseHostname)
				.map(async (url) => await this.crawlPage(url))
		);
	}

	async crawl() {
		await this.crawlPage(this.baseURL);
		return this.pages;
	}
}

export default ConcurrentCrawler;
