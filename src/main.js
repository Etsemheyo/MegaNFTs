import './style.css';
// --- DOM Elements ---
const connectButton = document.getElementById('connectButton');
const nftContainer = document.getElementById('nft-container');
const searchBar = document.getElementById('searchBar');
const searchButton = document.getElementById('searchButton');

// --- Alchemy Setup ---
const ALCHEMY_API_KEY = "SuLACI_I8i0yr4mcyc05R"; // The key provided by the user
const ALCHEMY_ENDPOINT = `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;

// --- State ---
let userAccount = null;

// --- Functions ---

/**
 * Connects to the user's Ethereum wallet and fetches their NFTs.
 */
async function connectWallet() {
  if (typeof window.ethereum !== 'undefined') {
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      userAccount = accounts[0];
      console.log('Wallet connected:', userAccount);
      updateConnectButton();

      // After connecting, fetch and display the NFTs
      await fetchAndDisplayNFTs(userAccount);

    } catch (error) {
      console.error('User rejected connection:', error);
      handleError('You rejected the connection. Please connect your wallet to use the app.');
    }
  } else {
    handleError('Please install a browser wallet like MetaMask to use this app!');
  }
}

/**
 * Handles the search button click. Validates the address and fetches NFTs.
 */
async function handleSearch() {
  const searchAddress = searchBar.value.trim();

  // Use ethers to validate the address
  if (!ethers.isAddress(searchAddress)) {
    handleError("Invalid Ethereum address. Please check the format and try again.");
    return;
  }

  console.log(`Searching for NFTs of address: ${searchAddress}`);
  await fetchAndDisplayNFTs(searchAddress);
}

/**
 * Handles the logic for sending an NFT to another address.
 * @param {Event} event The click event from the send button.
 */
async function handleSendNft(event) {
  const button = event.target;
  const contractAddress = button.dataset.contractAddress;
  const tokenId = button.dataset.tokenId;

  const recipientAddress = prompt("Enter the recipient's wallet address:");
  if (!recipientAddress || !ethers.isAddress(recipientAddress)) {
    alert("Invalid or empty recipient address.");
    return;
  }

  try {
    // A signer is needed to send a transaction
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();

    // The ABI (Application Binary Interface) for the transferFrom function
    const minimalAbi = [
      "function transferFrom(address from, address to, uint256 tokenId)"
    ];

    const nftContract = new ethers.Contract(contractAddress, minimalAbi, signer);

    // Show a loading state on the button
    button.textContent = 'Sending...';
    button.disabled = true;

    // Call the transferFrom function on the contract
    const tx = await nftContract.transferFrom(userAccount, recipientAddress, tokenId);

    console.log('Transaction sent:', tx.hash);
    alert(`Transaction sent! Waiting for confirmation... TX Hash: ${tx.hash}`);

    // Wait for the transaction to be confirmed
    await tx.wait();

    alert('NFT transferred successfully!');
    console.log('Transaction confirmed!');

    // Refresh the NFT list
    await fetchAndDisplayNFTs(userAccount);

  } catch (error) {
    console.error("Error sending NFT:", error);
    alert(`Error sending NFT: ${error.reason || error.message}`);
    // Re-enable the button if the transaction fails
    button.textContent = 'Send';
    button.disabled = false;
  }
}

/**
 * Fetches NFTs for a given address and displays them on the page.
 * @param {string} ownerAddress The address of the NFT owner.
 */
async function fetchAndDisplayNFTs(ownerAddress) {
  nftContainer.innerHTML = '<p>Loading your NFTs...</p>';

  const requestBody = {
    jsonrpc: "2.0",
    id: 1,
    method: "alchemy_getNfts",
    params: {
      owner: ownerAddress,
      "withMetadata": true,
      "pageSize": 100,
    }
  };

  try {
    const response = await fetch(ALCHEMY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    const data = await response.json();

    if (data.error) {
        throw new Error(`Alchemy API Error: ${data.error.message}`);
    }

    const nfts = data.result;
    console.log('NFTs found:', nfts);

    nftContainer.innerHTML = '';

    if (!nfts || nfts.ownedNfts.length === 0) {
      nftContainer.innerHTML = '<p>No NFTs found for this address.</p>';
      return;
    }

    for (const nft of nfts.ownedNfts) {
      const card = document.createElement('div');
      card.className = 'nft-card';

      // The image URL might be in nft.media[0].gateway or nft.rawMetadata.image
      const imageUrl = (nft.media && nft.media[0]?.gateway) || nft.rawMetadata?.image || 'https://via.placeholder.com/200';
      const name = nft.name || nft.rawMetadata?.name || 'No Name';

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
    console.error('Error fetching NFTs:', error);
    handleError('There was an error fetching your NFTs. Please check your API key or try again later.');
  }
}

/**
 * Updates the connect button text to show the connected address.
 */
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

/**
 * Displays an error message to the user.
 * @param {string} message The error message to display.
 */
function handleError(message) {
    // We can use the nftContainer to display errors as well
    nftContainer.innerHTML = `<p style="color: #ff6b6b;">${message}</p>`;
    // Or just use a simple alert
    alert(message);
}

// --- Event Listeners ---
connectButton.addEventListener('click', connectWallet);
searchButton.addEventListener('click', handleSearch);
searchBar.addEventListener('keypress', (event) => {
  if (event.key === 'Enter') {
    // Prevent the default form submission behavior if it's inside a form
    event.preventDefault();
    handleSearch();
  }
});

// Event listener for sending NFTs (using event delegation)
nftContainer.addEventListener('click', (event) => {
  if (event.target.classList.contains('send-nft-button')) {
    handleSendNft(event);
  }
});

console.log("NFT fetching script loaded.");
