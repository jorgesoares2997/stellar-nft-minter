#![no_std]

use soroban_sdk::{
  contract, contractimpl, contracttype, symbol_short, Address, Env, String,
};

#[derive(Clone)]
#[contracttype]
pub struct NftData {
  pub id: u64,
  pub owner: Address,
  pub name: String,
  pub uri: String,
  pub minted_at: u64,
}

#[derive(Clone)]
#[contracttype]
pub enum DataKey {
  Admin,
  NextId,
  TotalMinted,
  LatestId,
  Nft(u64),
}

// `symbol_short!` supports max 9 chars.
const NFT_MINTED: soroban_sdk::Symbol = symbol_short!("nftmint");

#[contract]
pub struct NftMinterContract;

#[contractimpl]
impl NftMinterContract {
  pub fn init(env: Env, admin: Address) {
    if env.storage().instance().has(&DataKey::Admin) {
      panic!("already initialized");
    }
    admin.require_auth();

    env.storage().instance().set(&DataKey::Admin, &admin);
    env.storage().instance().set(&DataKey::NextId, &1u64);
    env.storage().instance().set(&DataKey::TotalMinted, &0u64);
    env.storage().instance().set(&DataKey::LatestId, &0u64);
  }

  pub fn mint(env: Env, recipient: Address, name: String, uri: String) -> u64 {
    recipient.require_auth();

    let next_id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(1u64);
    let total: u64 = env.storage().instance().get(&DataKey::TotalMinted).unwrap_or(0u64);

    let nft = NftData {
      id: next_id,
      owner: recipient.clone(),
      name,
      uri,
      minted_at: env.ledger().sequence() as u64,
    };

    env.storage().instance().set(&DataKey::Nft(next_id), &nft);
    env.storage().instance().set(&DataKey::NextId, &(next_id + 1));
    env.storage().instance().set(&DataKey::TotalMinted, &(total + 1));
    env.storage().instance().set(&DataKey::LatestId, &next_id);

    env.events().publish((NFT_MINTED, recipient), next_id);
    next_id
  }

  pub fn get_total_minted(env: Env) -> u64 {
    env.storage()
      .instance()
      .get(&DataKey::TotalMinted)
      .unwrap_or(0u64)
  }

  pub fn get_latest_nft(env: Env) -> NftData {
    let latest_id: u64 = env.storage().instance().get(&DataKey::LatestId).unwrap_or(0u64);
    if latest_id == 0 {
      panic!("no NFTs minted yet");
    }
    env.storage()
      .instance()
      .get(&DataKey::Nft(latest_id))
      .expect("latest NFT missing")
  }
}

