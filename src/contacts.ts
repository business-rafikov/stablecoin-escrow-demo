/**
 * The private contact list.
 *
 * Checks that the buyer, supplier and arbiter all have a valid-looking email address, and keeps the
 * addresses in a local file per order. They never go to the blockchain, where they would be public
 * forever.
 */

import type { Address } from "viem";
import { readJson, writeJson } from "./files.ts";

export const ROLES = ["buyer", "supplier", "arbiter"] as const;
export type Role = (typeof ROLES)[number];
export type Contacts = Record<Role, string>;

const EMAIL = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;

/** Returns the three emails, or throws if one is missing or malformed. */
export function requireContacts(input: Partial<Record<Role, unknown>> | undefined): Contacts {
  const contacts = {} as Contacts;
  for (const role of ROLES) {
    const email = input?.[role];
    if (typeof email !== "string" || !EMAIL.test(email.trim())) {
      throw new Error(`A valid email address is required for the ${role}.`);
    }
    contacts[role] = email.trim();
  }
  return contacts;
}

/** Private contact list, kept in a local file and never on the blockchain. */
export class ContactBook {
  readonly #path: string;
  readonly #scope: string;

  constructor(path: string, chainId: number, escrow: Address) {
    this.#path = path;
    this.#scope = `${chainId}:${escrow.toLowerCase()}`;
  }

  get(orderId: bigint | string): Contacts | undefined {
    return this.#read()[this.#key(orderId)];
  }

  set(orderId: bigint | string, contacts: Contacts): void {
    writeJson(this.#path, { ...this.#read(), [this.#key(orderId)]: requireContacts(contacts) });
  }

  /** Fails early if the list cannot be read or written. */
  checkWritable(): void {
    writeJson(this.#path, this.#read());
  }

  #key(orderId: bigint | string): string {
    return `${this.#scope}:${orderId}`;
  }

  #read(): Record<string, Contacts> {
    return readJson(this.#path, {});
  }
}
