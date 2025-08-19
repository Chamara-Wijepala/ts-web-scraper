import { describe, expect, test, vi, beforeEach } from 'vitest';
import { normalizeURL, getURLsFromHTML, getHTML, crawlPage } from './crawl';

const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('normalizeURL', () => {
	test.each([
		['https://foo.bar.com/path/'],
		['https://foo.bar.com/path'],
		['http://foo.bar.com/path/'],
		['http://foo.bar.com/path'],
	])('normalizes "%s" to foo.bar.com/path', (input) => {
		expect(normalizeURL(input)).toBe('foo.bar.com/path');
	});
});

describe('getURLsFromHTML', () => {
	const baseURL = 'https://foo.bar.com';

	test('returns empty array when HTML contains no links', () => {
		const result = getURLsFromHTML('<!DOCTYPE html>', baseURL);

		expect(result).toHaveLength(0);
	});
	test('extracts single absolute URL', () => {
		const result = getURLsFromHTML(
			'<!DOCTYPE html><a href="https://foo.bar.com/path">Link</a>',
			baseURL
		);

		expect(result).toHaveLength(1);
		expect(result).toEqual(['https://foo.bar.com/path']);
		expect(result.every((url) => typeof url === 'string')).toBe(true);
	});
	test('extracts multiple absolute URLs', () => {
		const result = getURLsFromHTML(
			`<!DOCTYPE html>
			<a href="https://foo.bar.com/path">Link</a>
			<a href="https://foo.bar.com/another-path">Another link</a>
			`,
			baseURL
		);

		expect(result).toHaveLength(2);
		expect(result).toEqual([
			'https://foo.bar.com/path',
			'https://foo.bar.com/another-path',
		]);
		expect(result.every((url) => typeof url === 'string')).toBe(true);
	});
	test('converts single relative URL to absolute', () => {
		const result = getURLsFromHTML(
			'<!DOCTYPE html><a href="/relative-path">Relative link</a>',
			baseURL
		);

		expect(result).toHaveLength(1);
		expect(result).toEqual(['https://foo.bar.com/relative-path']);
	});
	test('converts multiple relative URLs to absolute', () => {
		const result = getURLsFromHTML(
			`<!DOCTYPE html>
			<a href="/path1">First relative</a>
			<a href="/path2">Second relative</a>
			`,
			baseURL
		);

		expect(result).toHaveLength(2);
		expect(result).toEqual([
			'https://foo.bar.com/path1',
			'https://foo.bar.com/path2',
		]);
	});
	// gets urls for external sites. but crawler is built to avoid them
	test('handles mixed absolute and relative URLs', () => {
		const result = getURLsFromHTML(
			`<!DOCTYPE html>
			<a href="https://external.com/absolute">Absolute</a>
			<a href="/relative">Relative</a>
			`,
			baseURL
		);

		expect(result).toHaveLength(2);
		expect(result).toEqual([
			'https://external.com/absolute',
			'https://foo.bar.com/relative',
		]);
	});
});

describe('getHTML', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.spyOn(console, 'log').mockImplementation(() => {});
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	test('fetches and returns HTML for successful response', async () => {
		const mockHTML = '<html><body>Test content</body></html>';
		const mockResponse = {
			status: 200,
			headers: {
				get: vi.fn().mockReturnValue('text/html'),
			},
			text: vi.fn().mockResolvedValue(mockHTML),
		};
		mockFetch.mockResolvedValueOnce(mockResponse);

		await getHTML('https://example.com');

		expect(mockFetch).toHaveBeenCalledWith('https://example.com');
		expect(mockResponse.text).toHaveBeenCalled();
		expect(console.log).toHaveBeenCalledWith(mockHTML);
	});
	test('prints error and returns for HTTP error status codes', async () => {
		mockFetch.mockResolvedValueOnce({
			status: 404,
			headers: {
				get: vi.fn().mockReturnValue('text/html'),
			},
		});

		await getHTML('https://example.com/notfound');

		expect(console.error).toHaveBeenCalledWith(
			expect.stringContaining('error')
		);
		expect(console.log).not.toHaveBeenCalled();
	});
	test('prints error and returns for non-HTML content type', async () => {
		mockFetch.mockResolvedValueOnce({
			status: 200,
			headers: {
				get: vi.fn().mockReturnValue('application/json'),
			},
		});

		await getHTML('https://example.com/api');

		expect(console.error).toHaveBeenCalledWith(
			expect.stringContaining('text/html')
		);
		expect(console.log).not.toHaveBeenCalled();
	});
	test('handles fetch network errors', async () => {
		mockFetch.mockRejectedValueOnce(new Error('Network error'));

		await getHTML('https://example.com');

		expect(console.error).toHaveBeenCalledWith(
			expect.stringContaining('Network error')
		);
	});
});

describe('crawlPage', () => {
	test('adds current URL to pages object', async () => {
		const result = await crawlPage(
			'https://example.com',
			'https://example.com'
		);

		expect(result).toHaveProperty('example.com');
		expect(result['example.com']).toBeGreaterThanOrEqual(1);
	});
	test('increments count for already visited URL', async () => {
		const existingPages = { 'example.com': 1 };

		const result = await crawlPage(
			'https://example.com',
			'https://example.com/',
			existingPages
		);

		expect(result['example.com']).toBe(2);
	});
	test('returns existing pages when URL is different domain', async () => {
		const existingPages = { 'example.com': 1 };

		const result = await crawlPage(
			'https://example.com',
			'https://different.com',
			existingPages
		);

		expect(result).toEqual(existingPages);
	});
	test('normalizes URLs as keys in pages object', async () => {
		const result = await crawlPage(
			'https://example.com',
			'https://example.com/',
			{}
		);

		// Should normalize to 'example.com' regardless of trailing slash
		expect(result).toHaveProperty('example.com');
		expect(result).not.toHaveProperty('https://example.com/');
	});
});
