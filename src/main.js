import './style.css';
import { Alchemy, Network } from 'alchemy-sdk';

// --- DOM Elements ---
const connectButton = document.getElementById('connectButton');
const nftContainer = document.getElementById('nft-container');
const searchBar = document.getElementById('searchBar');
const searchButton = document.getElementById('searchButton');

// --- Alchemy Setup ---
const ALCHEMY_API_KEY = "uBM099DbYDPygAEoky7Mv"; // The latest key from the user
const config = {
  apiKey: ALCHEMY_API_KEY,
  network: "eth-sepolia", // Using string for network
};
const alchemy = new Alchemy(config);

// --- State ---
let userAccount = null;

// --- Functions ---

async function connectWallet() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      userAccount = accounts[0];
      updateConnectButton();
      await fetchAndDisplayNFTs(userAccount);
    } catch (error) {
      handleError(`Could not connect to wallet: ${error.message}`);
    }
  } else {
    handleError('Please install a browser wallet like MetaMask to use this app!');
  }
}

async function handleSearch() {
  const searchAddress = searchBar.value.trim();
  if (!window.ethers.isAddress(searchAddress)) {
    handleError("Invalid Ethereum address. Please check the format and try again.");
    return;
  }
  await fetchAndDisplayNFTs(searchAddress);
}

async function handleSendNft(event) {
  const button = event.target;
  const contractAddress = button.dataset.contractAddress;
  const tokenId = button.dataset.tokenId;

  const recipientAddress = prompt("Enter the recipient's wallet address:");
  if (!recipientAddress || !window.ethers.isAddress(recipientAddress)) {
    alert("Invalid or empty recipient address.");
    return;
  }

  try {
    const provider = new window.ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const minimalAbi = ["function transferFrom(address from, address to, uint256 tokenId)"];
    const nftContract = new window.ethers.Contract(contractAddress, minimalAbi, signer);

    button.textContent = 'Sending...';
    button.disabled = true;

    const tx = await nftContract.transferFrom(userAccount, recipientAddress, tokenId);
    alert(`Transaction sent! Waiting for confirmation... TX Hash: ${tx.hash}`);
    await tx.wait();
    alert('NFT transferred successfully!');
    await fetchAndDisplayNFTs(userAccount);

  } catch (error) {
    alert(`Error sending NFT: ${error.reason || error.message}`);
    button.textContent = 'Send';
    button.disabled = false;
  }
}

async function fetchAndDisplayNFTs(ownerAddress) {
  nftContainer.innerHTML = '<p>Loading your NFTs...</p>';
  try {
    const nfts = await alchemy.nft.getNftsForOwner(ownerAddress);
    nftContainer.innerHTML = '';

    if (nfts.ownedNfts.length === 0) {
      nftContainer.innerHTML = '<p>No NFTs found for this address.</p>';
      return;
    }

    for (const nft of nfts.ownedNfts) {
      const card = document.createElement('div');
      card.className = 'nft-card';
      const imageUrl = nft.image?.cachedUrl || 'https://via.placeholder.com/200';
      const name = nft.name || 'No Name';

      card.innerHTML = `
        <img src="${imageUrl}" alt="${name}" style="width:100%; border-radius: 8px;">
        <h3>${name}</h3>
      `;

      if (userAccount && ownerAddress.toLowerCase() === userAccount.toLowerCase()) {
        const sendButton = document.createElement('button');
        sendButton.textContent = 'Send';
        sendButton.className = 'send-nft-button';
        sendButton.dataset.contractAddress = nft.contract.address;
        sendButton.dataset.tokenId = nft.tokenId;
        card.appendChild(sendButton);
      }
      nftContainer.appendChild(card);
    }
  } catch (error) {
    handleError(`Failed to fetch NFTs: ${error.message}. Please check your API key and network settings.`);
  }
}

function updateConnectButton() {
  if (userAccount) {
    const truncatedAddress = `${userAccount.substring(0, 6)}...${userAccount.substring(userAccount.length - 4)}`;
    connectButton.textContent = `Connected: ${truncatedAddress}`;
    connectButton.disabled = true;
  } else {
    connectButton.textContent = 'Connect Wallet';
    connectButton.disabled = false;
  }
}

function handleError(message) {
    nftContainer.innerHTML = `<p style="color: #ff6b6b;">${message}</p>`;
    alert(message);
}

// --- Event Listeners ---
connectButton.addEventListener('click', connectWallet);
searchButton.addEventListener('click', handleSearch);
searchBar.addEventListener('keypress', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleSearch();
  }
});
nftContainer.addEventListener('click', (event) => {
  if (event.target.classList.contains('send-nft-button')) {
    handleSendNft(event);
  }
});
