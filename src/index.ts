import { argv } from 'process';
import { crawlPage, crawlSiteAsync } from './crawl';
import printReport from './printReport';

async function main() {
	// first and second values are process.execPath and path to this ts file
	if (argv.length == 2) {
		console.log('Error: No url provided');
		process.exit(1);
	}
	if (argv.length > 3) {
		console.log(`Error: Expected 1 argument but received ${argv.length - 2}`);
		process.exit(1);
	}

	let baseURL = argv[2];
	// remove trailing / from baseURL because href of anchor tags retrieved from
	// JSDOM have a / at the start. This prevents urls with multiple trailing /
	if (baseURL.charAt(baseURL.length - 1) === '/') {
		baseURL = baseURL.slice(0, -1);
	}

	// const pages = await crawlPage(baseURL, baseURL);
	const pages = await crawlSiteAsync(baseURL, 10);

	printReport(baseURL, pages);
}

main();
