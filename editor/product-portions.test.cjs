const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const model = require('./content-model.js');
const { prepareSite } = require('./site-builder.js');
const source = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));
const data = model.validate(source);
const product = data.products.find(item => item.id === 'crispy-farfurie');

test('Small and large crispy portions share one menu card and one dialog', () => {
    assert.ok(product);
    assert.equal(product.name, 'Crispy la farfurie mic/mare');
    assert.ok(!data.products.some(item => ['crispy-mic-farfurie', 'crispy-mare-farfurie'].includes(item.id)));
    const menu = model.renderMenu(data);
    assert.equal((menu.match(/data-product-id="crispy-farfurie"/g) || []).length, 1);
    assert.equal((menu.match(/<dialog\b[^>]*\sid="product-crispy-farfurie"/g) || []).length, 1);
});

test('The card shows both prices and weights, with piece counts only in the dialog', () => {
    const card = model.renderProduct(product, data.business, { modal: true });
    const dialog = model.renderProductDialog(product, data.business);
    for (const html of [card, dialog]) {
        assert.ok(html.includes('400/700 g'));
        assert.ok(html.includes('27/33 <span>lei</span>'));
    }
    assert.doesNotMatch(card, /[35] crispy-uri/);
    assert.ok(dialog.includes('3 crispy-uri'));
    assert.ok(dialog.includes('5 crispy-uri'));
});

test('Rebuilding pages and revalidating editor data preserve the combined portions', () => {
    const home = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const site = prepareSite(home, JSON.parse(JSON.stringify(data)));
    assert.ok(site.pages['meniu.html'].includes('400/700 g'));
    assert.ok(site.pages['meniu.html'].includes('27/33 <span>lei</span>'));
    assert.deepEqual(site.data.products.find(item => item.id === product.id), product);
});

test('Large portions require valid paired prices and weights', () => {
    for (const values of [
        { largePrice: -1 }, { largePrice: 1.001 }, { largePrice: undefined },
        { largeGrams: 0 }, { largeGrams: 400 }, { largeGrams: 700.5 },
        { largeGrams: undefined }, { grams: null }
    ]) {
        const invalid = structuredClone(source);
        Object.assign(invalid.products.find(item => item.id === product.id), values);
        assert.throws(() => model.validate(invalid));
    }
});

test('Dialog-only descriptions stay escaped and ordinary products are unchanged', () => {
    const dialog = model.renderProductDialog({ ...product, dialogDescription: '<img src=x onerror=alert(1)>' }, data.business);
    assert.ok(dialog.includes('&lt;img'));
    assert.ok(!dialog.includes('<img src=x'));
    const regular = model.renderProduct(data.products[0], data.business);
    assert.ok(regular.includes('700 g'));
    assert.ok(regular.includes('29 <span>lei</span>'));
});
