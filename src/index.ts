#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { sqlFormatter } from "./tools/sql-formatter.js";
import { sqlExplainer } from "./tools/sql-explainer.js";
import { schemaAnalyzer } from "./tools/schema-analyzer.js";
import { queryBuilder } from "./tools/query-builder.js";
import { migrationGenerator } from "./tools/migration-generator.js";

const server = new Server(
  {
    name: "mcp-database-tools",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "sql_format",
      description:
        "Format and prettify SQL queries with proper indentation, uppercased keywords, and aligned columns. Supports MySQL, PostgreSQL, and SQLite syntax.",
      inputSchema: {
        type: "object" as const,
        properties: {
          sql: {
            type: "string",
            description: "The SQL query to format",
          },
          dialect: {
            type: "string",
            enum: ["mysql", "postgresql", "sqlite", "generic"],
            description: "SQL dialect (default: generic)",
          },
          indent_size: {
            type: "number",
            description: "Number of spaces for indentation (default: 2)",
          },
          uppercase: {
            type: "boolean",
            description: "Uppercase SQL keywords (default: true)",
          },
          align_columns: {
            type: "boolean",
            description:
              "Place each SELECT column on its own line (default: true)",
          },
        },
        required: ["sql"],
      },
    },
    {
      name: "sql_explain",
      description:
        "Take a SQL query and explain what it does in plain English, step by step. Identifies tables, columns, conditions, and provides optimization tips.",
      inputSchema: {
        type: "object" as const,
        properties: {
          sql: {
            type: "string",
            description: "The SQL query to explain",
          },
        },
        required: ["sql"],
      },
    },
    {
      name: "schema_analyze",
      description:
        "Parse CREATE TABLE statements to extract tables, columns, types, constraints, foreign keys, and indexes. Generates an ER diagram in Mermaid format.",
      inputSchema: {
        type: "object" as const,
        properties: {
          sql: {
            type: "string",
            description:
              "SQL containing CREATE TABLE statements (can include multiple tables)",
          },
        },
        required: ["sql"],
      },
    },
    {
      name: "query_build",
      description:
        'Build SQL queries from natural language descriptions. Example: "get all users who signed up this month and have at least 3 orders" generates the corresponding SQL.',
      inputSchema: {
        type: "object" as const,
        properties: {
          description: {
            type: "string",
            description: "Natural language description of the desired query",
          },
          dialect: {
            type: "string",
            enum: ["mysql", "postgresql", "sqlite", "generic"],
            description: "SQL dialect (default: postgresql)",
          },
          schema_hint: {
            type: "string",
            description:
              "Optional schema context (table/column names) to improve accuracy",
          },
        },
        required: ["description"],
      },
    },
    {
      name: "migration_generate",
      description:
        "Compare two schemas (old vs new CREATE TABLE statements) and generate ALTER TABLE migration statements with both up and down migrations.",
      inputSchema: {
        type: "object" as const,
        properties: {
          old_schema: {
            type: "string",
            description: "The old/current schema (CREATE TABLE statements)",
          },
          new_schema: {
            type: "string",
            description: "The new/target schema (CREATE TABLE statements)",
          },
          dialect: {
            type: "string",
            enum: ["mysql", "postgresql", "sqlite", "generic"],
            description: "SQL dialect for migration syntax (default: postgresql)",
          },
        },
        required: ["old_schema", "new_schema"],
      },
    },
  ],
}));

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "sql_format": {
        const result = sqlFormatter(
          args?.sql as string,
          args?.dialect as string | undefined,
          args?.indent_size as number | undefined,
          args?.uppercase as boolean | undefined,
          args?.align_columns as boolean | undefined
        );
        return {
          content: [{ type: "text", text: result }],
        };
      }

      case "sql_explain": {
        const result = sqlExplainer(args?.sql as string);
        return {
          content: [
            { type: "text", text: JSON.stringify(result, null, 2) },
          ],
        };
      }

      case "schema_analyze": {
        const result = schemaAnalyzer(args?.sql as string);
        return {
          content: [
            { type: "text", text: JSON.stringify(result, null, 2) },
          ],
        };
      }

      case "query_build": {
        const result = queryBuilder(
          args?.description as string,
          args?.dialect as string | undefined,
          args?.schema_hint as string | undefined
        );
        return {
          content: [
            { type: "text", text: JSON.stringify(result, null, 2) },
          ],
        };
      }

      case "migration_generate": {
        const result = migrationGenerator(
          args?.old_schema as string,
          args?.new_schema as string,
          args?.dialect as string | undefined
        );
        return {
          content: [
            { type: "text", text: JSON.stringify(result, null, 2) },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error: any) {
    return {
      content: [{ type: "text", text: `Error: ${error.message}` }],
      isError: true,
    };
  }
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP Database Tools server running on stdio");
}

main().catch(console.error);
