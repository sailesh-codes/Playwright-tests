import { test, expect } from '@playwright/test';

test.describe('API: RESTful CRUD Operations & Error Handling', () => {
  let createdItemId: number | string = 1;

  test('Check fetching a list of items from the server', async ({ request }) => {
    const response = await request.get('/products?limit=5&select=title,price');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toHaveProperty('products');
    expect(Array.isArray(body.products)).toBeTruthy();
    expect(body.products.length).toBeLessThanOrEqual(5);

    if (body.products.length > 0) {
      const firstItem = body.products[0];
      expect(firstItem).toHaveProperty('title');
      expect(firstItem).toHaveProperty('price');
      console.log(`[INFO] GET Sample Record: ID ${firstItem.id} - "${firstItem.title}"`);
    }
  });

  test('Check fetching a single item by its ID', async ({ request }) => {
    const response = await request.get(`/products/1`);
    expect(response.status()).toBe(200);

    const item = await response.json();
    expect(item).toHaveProperty('id', 1);
    expect(item).toHaveProperty('title');
    console.log(`[INFO] Fetched product id=1: "${item.title}"`);
  });

  test('Check creating a new item on the server', async ({ request }) => {
    const newProduct = {
      title: 'Automated Playwright Test Item',
      description: 'Created by universal playwright test hub',
      price: 99.99,
      category: 'testing',
    };

    const response = await request.post('/products/add', {
      data: newProduct,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    expect([200, 201]).toContain(response.status());

    const created = await response.json();
    expect(created).toHaveProperty('id');
    expect(created.title).toBe(newProduct.title);
    createdItemId = created.id;
    console.log(`[INFO] POST successfully created item with ID: ${createdItemId}`);
  });

  test('Check updating an existing item on the server', async ({ request }) => {
    const updateData = {
      title: 'Updated Test Item Title',
    };

    const response = await request.put(`/products/1`, {
      data: updateData,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    expect([200, 204]).toContain(response.status());

    const updated = await response.json();
    expect(updated.title).toBe(updateData.title);
    console.log(`[INFO] PUT updated resource successfully.`);
  });

  test('Check deleting an item from the server', async ({ request }) => {
    const response = await request.delete(`/products/1`);
    expect([200, 204]).toContain(response.status());

    const deleted = await response.json();
    expect(deleted.isDeleted || response.status() === 204 || deleted.id).toBeTruthy();
    console.log(`[INFO] DELETE removed resource successfully.`);
  });

  test('Check that asking for an item that does not exist gives a missing error', async ({ request }) => {
    const response = await request.get('/products/99999999');
    expect(response.status()).toBe(404);
    console.log(`[INFO] 404 Not Found verified for non-existent resource.`);
  });
});
