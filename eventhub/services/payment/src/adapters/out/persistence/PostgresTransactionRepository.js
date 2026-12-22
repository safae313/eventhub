const { TransactionRepository } = require("../../../application/ports/out/TransactionRepository");
const { Transaction } = require("../../../domain/Transaction");

class PostgresTransactionRepository extends TransactionRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async save(transaction) {
    await this.pool.query(
      `INSERT INTO transactions
       (id, order_id, amount, currency, status, provider_transaction_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        transaction.id,
        transaction.orderId,
        transaction.amount,
        transaction.currency,
        transaction.status,
        transaction.providerTransactionId,
        transaction.createdAt,
      ],
    );
  }

  async findById(id) {
    const result = await this.pool.query(
      "SELECT * FROM transactions WHERE id = $1",
      [id],
    );
    return result.rows.length ? Transaction.fromPersistence(result.rows[0]) : null;
  }

  async findByOrderId(orderId) {
    const result = await this.pool.query(
      "SELECT * FROM transactions WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1",
      [orderId],
    );
    return result.rows.length ? Transaction.fromPersistence(result.rows[0]) : null;
  }

  async update(transaction) {
    await this.pool.query(
      `UPDATE transactions
       SET status = $1, provider_transaction_id = $2
       WHERE id = $3`,
      [
        transaction.status,
        transaction.providerTransactionId,
        transaction.id,
      ],
    );
  }
}

module.exports = { PostgresTransactionRepository };
