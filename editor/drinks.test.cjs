const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const model = require('./content-model.js');
const { prepareSite } = require('./site-builder.js');
const root = path.join(__dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));
const data = model.validate(source);
const drinks = data.products.filter(item => item.category === 'bauturi');
const newIds = ['sprite-sticla', 'fanta-doza', 'fanta-sticla', 'dorna-carbogazoasa', 'dorna-plata'];

test('Every requested drink has its own saved photograph', () => {
    for (const id of newIds) assert.ok(drinks.some(item => item.id === id));
    assert.equal(new Set(drinks.map(item => item.image)).size, drinks.length);
    for (const item of drinks) {
        assert.ok(item.image.startsWith('assets/drinks/'));
        assert.ok(fs.existsSync(path.join(root, item.image)));
    }
});

test('Drink volumes appear only in descriptions, not in titles, image attributes or facts', () => {
    for (const item of drinks) {
        const card = model.renderProduct(item, data.business, { modal: true });
        const dialog = model.renderProductDialog(item, data.business);
        assert.doesNotMatch(card.replace(/<p class="food-description">[\s\S]*?<\/p>/g, ''), /\d+\s*ml\b/i);
        assert.doesNotMatch(dialog.replace(/<p class="product-dialog-description">[\s\S]*?<\/p>/g, ''), /\d+\s*ml\b/i);
        if (item.grams !== null) assert.ok(card.includes(item.grams + ' ml'));
    }
});

test('Unconfirmed drink prices stay unknown instead of becoming zero', () => {
    const item = { ...drinks[0], price: null };
    const candidate = { ...data, products: [item] };
    assert.equal(model.validate(candidate).products[0].price, null);
    for (const html of [model.renderProduct(item, data.business), model.renderProductDialog(item, data.business)]) {
        assert.ok(html.includes('Preț de confirmat'));
        assert.doesNotMatch(html, />0 <span>lei|NaN|null/);
    }
    for (const price of [0, -1, 1.001]) assert.throws(() => model.validate({ ...candidate, products: [{ ...item, price }] }));
    assert.throws(() => model.validate({ ...candidate, products: [{ ...data.products[0], price: null }] }));
});

test('All drink cards and dialogs survive regeneration with matching image paths', () => {
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const menu = prepareSite(home, data).pages['meniu.html'];
    for (const item of drinks) {
        assert.ok(menu.includes('data-product-id="' + item.id + '"'));
        assert.ok(menu.includes('id="product-' + item.id + '"'));
        assert.equal(menu.split('src="' + item.image + '"').length - 1, 2);
    }
});
