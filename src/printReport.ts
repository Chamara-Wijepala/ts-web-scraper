export default function printReport(
	baseURL: string,
	pages: Record<string, number>
) {
	console.log(`
=======================================
    REPORT for ${baseURL}
=======================================
  `);

	const sorted = Object.entries(pages).sort((a, b) => b[1] - a[1]);

	sorted.forEach((log) => {
		console.log(`Found ${log[1]} internal links to ${log[0]}`);
	});
}
