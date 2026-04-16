import {
  Address,
  Contract,
  Networks,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { CONTRACT_ID, SOROBAN_RPC_URL } from "./config";
import { WalletAppError, signXdr } from "./wallet";

const server = new rpc.Server(SOROBAN_RPC_URL);
const EVENT_LEDGER_WINDOW = 5000;

export type TxState = "idle" | "pending" | "success" | "failed";

export type NftData = {
  id: number;
  owner: string;
  name: string;
  uri: string;
  mintedAt: number;
};

function requireContractId() {
  if (!CONTRACT_ID) throw new Error("Missing VITE_CONTRACT_ID.");
}

export async function readTotalMinted(sourcePublicKey: string): Promise<number> {
  requireContractId();
  const contract = new Contract(CONTRACT_ID);
  const source = await server.getAccount(sourcePublicKey);

  const tx = new TransactionBuilder(source, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  }).addOperation(contract.call("get_total_minted")).setTimeout(30).build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  const value = sim.result?.retval ? scValToNative(sim.result.retval) : null;
  if (value == null) return 0;
  return Number(value);
}

export async function readLatestNft(sourcePublicKey: string): Promise<NftData | null> {
  requireContractId();
  const contract = new Contract(CONTRACT_ID);
  const source = await server.getAccount(sourcePublicKey);

  const tx = new TransactionBuilder(source, {
    fee: "100000",
    networkPassphrase: Networks.TESTNET,
  }).addOperation(contract.call("get_latest_nft")).setTimeout(30).build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);

  const value = sim.result?.retval ? scValToNative(sim.result.retval) : null;
  if (!value || typeof value !== "object") return null;

  const obj = value as any;
  return {
    id: Number(obj.id ?? 0),
    owner: String(obj.owner ?? ""),
    name: String(obj.name ?? ""),
    uri: String(obj.uri ?? ""),
    mintedAt: Number(obj.minted_at ?? obj.mintedAt ?? 0),
  };
}

export async function mintNft(publicKey: string, name: string, uri: string) {
  requireContractId();
  const contract = new Contract(CONTRACT_ID);
  const source = await server.getAccount(publicKey);

  const tx = new TransactionBuilder(source, {
    fee: "300000",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      contract.call(
        "mint",
        new Address(publicKey).toScVal(),
        // Contract expects soroban_sdk::String, but stellar-sdk typings are coarse.
        nativeToScVal(name, { type: "string" } as any),
        nativeToScVal(uri, { type: "string" } as any)
      )
    )
    .setTimeout(180)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const err = String(sim.error ?? "Simulation failed");
    if (/insufficient|balance/i.test(err)) {
      throw new WalletAppError("INSUFFICIENT_BALANCE", "Insufficient balance for minting.");
    }
    throw new Error(err);
  }

  const prepared = rpc.assembleTransaction(tx, sim).build();
  const signed = await signXdr(prepared.toXDR(), Networks.TESTNET);
  const txSigned = TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET) as Transaction;

  const sendResp = await server.sendTransaction(txSigned);
  return sendResp.hash;
}

export async function waitForTx(hash: string) {
  for (let i = 0; i < 20; i += 1) {
    try {
      const tx = await server.getTransaction(hash);
      if (tx.status === rpc.Api.GetTransactionStatus.SUCCESS) return tx;
      if (tx.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error(`Transaction failed: ${tx.resultXdr}`);
      }
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      if (/Bad union switch/i.test(msg)) {
        throw new Error(
          "RPC response could not be decoded (XDR mismatch). Upgrade `@stellar/stellar-sdk` and restart the dev server."
        );
      }
      throw e;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error("Transaction confirmation timeout");
}

export function contractIdToString(contractId: unknown): string {
  if (contractId == null) return "";
  return String(contractId);
}

export async function getRecentEvents(): Promise<any[]> {
  requireContractId();
  const { sequence: latest } = await server.getLatestLedger();
  const startLedger = Math.max(1, latest - EVENT_LEDGER_WINDOW);

  const events = await server.getEvents({
    startLedger,
    endLedger: latest,
    filters: [{ type: "contract", contractIds: [CONTRACT_ID] }],
    limit: 10,
  });

  return events.events ?? [];
}

