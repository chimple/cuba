const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const publicAssets = path.resolve(
  __dirname,
  '../android/app/src/main/assets/public',
);
const sourcePath = path.join(publicAssets, 'databases', 'import.json');
const outputDir = path.join(publicAssets, 'assets', 'databases');

const toLiteral = (value) => {
  if (value === null) return 'NULL';
  if (typeof value === 'string') return `'${value.replace(/'/g, "''")}'`;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  throw new Error(`Unsupported value in import.json: ${JSON.stringify(value)}`);
};

const toColumnDefinition = ({ column, foreignkey, constraint, value }) => {
  if (column) return `${column} ${value}`;
  if (foreignkey) return `FOREIGN KEY (${foreignkey}) ${value}`;
  return `CONSTRAINT ${constraint} ${value}`;
};

const createSchema = (db, { name, schema = [], indexes, triggers }) => {
  if (schema.length) {
    db.run(
      `CREATE TABLE IF NOT EXISTS ${name} (${schema.map(toColumnDefinition).join(',')});`,
    );
    const columns = schema.map(({ column }) => column);
    if (columns.includes('last_modified') && columns.includes('sql_deleted')) {
      db.run(
        `CREATE TRIGGER IF NOT EXISTS ${name}_trigger_last_modified AFTER UPDATE ON ${name} FOR EACH ROW WHEN NEW.last_modified <= OLD.last_modified BEGIN UPDATE ${name} SET last_modified = (strftime('%s','now')) WHERE id=NEW.id; END;`,
      );
    }
  }
  for (const index of indexes ?? []) {
    const mode = index.mode ? `${index.mode} ` : '';
    db.run(
      `CREATE ${mode}INDEX IF NOT EXISTS ${index.name} ON ${name} (${index.value});`,
    );
  }
  for (const trigger of triggers ?? []) {
    const event = trigger.timeevent.replace(/ ON$/i, '');
    const condition = trigger.condition ? `${trigger.condition} ` : '';
    db.run(
      `CREATE TRIGGER IF NOT EXISTS ${trigger.name} ${event} ON ${name} ${condition}${trigger.logic}`,
    );
  }
};

const insertRows = (db, { name, values = [] }) => {
  if (!values.length) return;

  const columns = db
    .exec(`PRAGMA table_info(${name});`)[0]
    .values.map((column) => column[1]);
  const deletedIndex = columns.indexOf('sql_deleted');
  const insertPrefix = `INSERT OR REPLACE INTO ${name}(${columns.join(',')}) VALUES `;
  const deletedIds = [];

  for (const row of values) {
    if (row.length !== columns.length) {
      throw new Error(
        `Table ${name}: row has ${row.length} values, expected ${columns.length}`,
      );
    }
    if (deletedIndex >= 0 && row[deletedIndex] === 1) {
      deletedIds.push(toLiteral(row[0]));
      continue;
    }
    db.run(`${insertPrefix}(${row.map(toLiteral).join(',')});`);
  }

  if (deletedIds.length) {
    db.run(
      `DELETE FROM ${name} WHERE ${columns[0]} IN (${deletedIds.join(',')});`,
    );
  }
};

const buildDatabase = async (importJson) => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  try {
    db.run(`PRAGMA user_version = ${Number(importJson.version)};`);
    db.run('BEGIN;');
    importJson.tables.forEach((table) => createSchema(db, table));
    importJson.tables.forEach((table) => insertRows(db, table));
    for (const view of importJson.views ?? []) {
      db.run(`CREATE VIEW IF NOT EXISTS ${view.name} AS ${view.value};`);
    }
    db.run('COMMIT;');
    return db.export();
  } finally {
    db.close();
  }
};

const main = async () => {
  const platform = process.env.CAPACITOR_PLATFORM_NAME;
  if (platform && platform !== 'android') return;

  const importJson = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const database = await buildDatabase(importJson);
  const outputPath = path.join(outputDir, `${importJson.database}SQLite.db`);

  fs.rmSync(outputDir, { recursive: true, force: true });
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, database);
  console.log(
    `Prebuilt database written to ${outputPath} (${(database.length / 1048576).toFixed(1)} MB)`,
  );
};

if (require.main === module) {
  main().catch((error) => {
    console.error('Failed to build the prebuilt database:', error);
    process.exit(1);
  });
}

module.exports = { buildDatabase };
