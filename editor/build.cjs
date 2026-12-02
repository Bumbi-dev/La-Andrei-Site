const fs = require('node:fs');
const path = require('node:path');
const { prepareSite, replaceRegion } = require('./site-builder.js');

function build(directory = path.resolve(__dirname, '..')) {
    // Load the editable content and the HTML template used to generate the site.
    const source = path.join(directory, 'editor', 'site.json');
    const input = JSON.parse(fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, ''));
    const home = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    
    // Convert the template and JSON into finished pages and editor data.
    const { data, pages, referencedAssets, editorData } = prepareSite(home, input);

    // Validate product images before writing the generated output.
    for (const product of data.products) {
        const imagePath = path.resolve(directory, product.image);
        const assetRoot = path.join(directory, 'assets') + path.sep;
        if (!imagePath.startsWith(assetRoot) || !fs.existsSync(imagePath) || !fs.statSync(imagePath).isFile()) throw new Error('Imagine inexistentă pentru ' + product.name + ': ' + product.image);
    }

    // Validate referenced assets and prevent paths outside the assets/ folder.
    for (const asset of referencedAssets) {
        const assetPath = path.resolve(directory, asset);
        if (!assetPath.startsWith(path.join(directory, 'assets') + path.sep) || !fs.existsSync(assetPath)) throw new Error('Fișierul public lipsește: ' + asset);
    }

    // Save data needed by the site's editor.
    fs.mkdirSync(path.join(directory, 'editor'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'editor', 'editor-data.js'), editorData, 'utf8');

    // Generate the public site directly in the project root.
    // There is intentionally no second dist/ copy to keep the project single-source.
    for (const [filename, page] of Object.entries(pages)) {
        fs.writeFileSync(path.join(directory, filename), page, 'utf8');
    }
    // Return a summary for the CLI message and for callers importing build().
    return { products: data.products.length, visibleProducts: data.products.filter(item => item.visible).length, exampleReviews: data.reviews.filter(review => review.visible).length };
}

if (require.main === module) {
    try {
        // Run automatically only when this file is executed directly.
        const result = build();
        console.log('Site actualizat: ' + result.visibleProducts + ' produse afișate și ' + result.exampleReviews + ' recenzii demonstrative.');
    } catch (error) {
        console.error('Actualizarea a fost oprită: ' + error.message);
        process.exitCode = 1;
    }
}

module.exports = { build, replaceRegion };
