import { useEffect, useMemo, useState } from "react";
import { CONTRACT_ID } from "./lib/config";
import type { NftData, TxState } from "./lib/contract";
import {
  contractIdToString,
  getRecentEvents,
  mintNft,
  readLatestNft,
  readTotalMinted,
  waitForTx,
} from "./lib/contract";
import { WalletAppError, connectWallet } from "./lib/wallet";

type Status = { state: TxState; message: string; hash?: string };

export default function App() {
  const [wallet, setWallet] = useState<string>("");
  const [walletError, setWalletError] = useState<string>("");

  const [totalMinted, setTotalMinted] = useState<number>(0);
  const [latestNft, setLatestNft] = useState<NftData | null>(null);

  const [name, setName] = useState<string>("My NFT");
  const [uri, setUri] = useState<string>("https://example.com/metadata.json");

  const [status, setStatus] = useState<Status>({ state: "idle", message: "Ready" });
  const [events, setEvents] = useState<string[]>([]);

  const syncData = async (pk: string) => {
    const latest = await readLatestNft(pk).catch(() => null);
    const total = await readTotalMinted(pk);
    const eventData = await getRecentEvents().catch(() => []);

    setTotalMinted(total);
    setLatestNft(latest);
    setEvents(
      eventData
        .slice(-8)
        .reverse()
        .map((e: any) => `${e.ledger ?? "?"}: ${e.type ?? ""} ${contractIdToString(e.contractId).slice(0, 12)}`
        )
    );
  };

  const onConnect = async () => {
    setWalletError("");
    setStatus({ state: "idle", message: "Ready" });
    try {
      const pk = await connectWallet();
      setWallet(pk);
      await syncData(pk);
    } catch (error: any) {
      const walletErr = error as WalletAppError;
      setWalletError(walletErr.code ? `${walletErr.code}: ${walletErr.message}` : walletErr.message);
      setStatus({ state: "failed", message: walletErr.message || "Wallet connection failed." });
    }
  };

  const onMint = async () => {
    if (!wallet) {
      setStatus({ state: "failed", message: "Connect wallet first." });
      return;
    }

    setStatus({ state: "pending", message: "Submitting NFT mint..." });
    try {
      const hash = await mintNft(wallet, name.trim(), uri.trim());
      setStatus({ state: "pending", message: "Waiting for confirmation...", hash });
      await waitForTx(hash);
      setStatus({ state: "success", message: "NFT minted on testnet.", hash });
      await syncData(wallet);
    } catch (error: any) {
      const appErr = error as WalletAppError;
      if (appErr instanceof WalletAppError) {
        setStatus({ state: "failed", message: `${appErr.code}: ${appErr.message}` });
      } else {
        setStatus({ state: "failed", message: String(error?.message ?? "Mint failed") });
      }
    }
  };

  useEffect(() => {
    if (!wallet) return;
    const id = setInterval(() => {
      syncData(wallet).catch(() => undefined);
    }, 8000);
    return () => clearInterval(id);
  }, [wallet]);

  const explorerTx = useMemo(() => {
    if (!status.hash) return "";
    return `https://stellar.expert/explorer/testnet/tx/${status.hash}`;
  }, [status.hash]);

  return (
    <main className="container">
      <header className="card hero">
        <span className="badge">NFT Minter · Soroban · Testnet</span>
        <h1>NFT Minter</h1>
        <p className="sub">Mint a simple NFT with on-chain metadata and see live status updates.</p>
        <p className="mono break">
          Contract: {CONTRACT_ID || "Set VITE_CONTRACT_ID in .env.local"}
        </p>
      </header>

      <div className="grid">
        <section className="card">
          <h2>Wallet</h2>
          <button onClick={onConnect} disabled={!CONTRACT_ID}>
            {wallet ? "Connected" : "Connect Wallet"}
          </button>
          <p className="mono break">{wallet || "Not connected"}</p>
          {walletError && <p className="error">{walletError}</p>}
        </section>

        <section className="card">
          <h2>Mint</h2>
          <div className="option">
            <label className="label">
              <span className="mono">Name</span>
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
              placeholder="NFT name"
            />
          </div>
          <div className="option">
            <label className="label">
              <span className="mono">URI</span>
            </label>
            <input
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              className="input"
              placeholder="https://.../metadata.json"
            />
          </div>

          <button disabled={!wallet || status.state === "pending"} onClick={onMint}>
            Mint NFT
          </button>
        </section>

        <section className="card">
          <h2>Transaction Status</h2>
          <p>
            State: <strong>{status.state}</strong>
          </p>
          <p>{status.message}</p>
          {status.hash && (
            <a className="mono" href={explorerTx} target="_blank" rel="noreferrer">
              View transaction
            </a>
          )}
        </section>

        <section className="card">
          <h2>Live Minted Status</h2>
          <p className="count">Total minted: {totalMinted}</p>
          {latestNft ? (
            <div className="option">
              <p className="mono">Latest ID: {latestNft.id}</p>
              <p>
                <strong>{latestNft.name}</strong>
              </p>
              <p className="mono break">Owner: {latestNft.owner}</p>
              <p className="mono break">URI: {latestNft.uri}</p>
            </div>
          ) : (
            <p className="mono">No NFTs yet (or contract uninitialized).</p>
          )}
        </section>

        <section className="card">
          <h2>Recent Events</h2>
          <ul className="mono" style={{ textAlign: "left" }}>
            {events.length ? events.map((e) => <li key={e}>{e}</li>) : <li>No events yet.</li>}
          </ul>
        </section>
      </div>
    </main>
  );
}
