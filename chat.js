// Store the TMI client globally
let client = null;
let botEnabled = false;
let lastMessageTime = Date.now();
let conversationHistory = [];
let volume = 0.5;
let newMessagesReceived = false;
let isPondering = false;
let messagesQueue = []; // Queue to collect messages while the bot is pondering
let processedMessageIds = new Set(); // Track processed message IDs
let longTermMemory = []; // Store important interactions for long-term context
let isSpeaking = false; // Track if TTS is currently speaking
let speechQueue = []; // Queue for TTS sentences
let popoutWindow = null; // Reference to popout window
let allChatMessages = []; // Store all chat messages for popout
let selectedVoice = 'en-male';
let advancedTts = false;
let voiceCloneFile = null;
let advancedTtsMode = 'models'; // 'models' or 'clone'
let ttsHistory = []; // Store completed TTS items
let currentTtsItem = null; // Track currently playing TTS item
let isCheckingForResponse = false; // Prevent multiple response check loops
let botResponseCooldown = false; // Prevent rapid responses
let botUsername = null; // Track bot's username to prevent self-responses

// Initialize elements
const channelInput = document.getElementById('channel-input');
const connectButton = document.getElementById('connect-btn');
const chatBox = document.getElementById('chat-box');
const statusDiv = document.getElementById('status');
const botToggle = document.getElementById('bot-enabled');
const botContext = document.getElementById('bot-context');
const volumeControl = document.getElementById('volume-control');
const stopSpeechButton = document.getElementById('stop-speech');
const themeSelect = document.getElementById('theme-select');
const popoutButton = document.getElementById('popout-chat');
const voiceSelect = document.getElementById('voice-select');
const advancedTtsToggle = document.getElementById('advanced-tts');
const advancedTtsOptions = document.getElementById('advanced-tts-options');
const advancedModelsRadio = document.getElementById('advanced-models');
const voiceCloneRadio = document.getElementById('voice-clone');
const voiceFileLabel = document.getElementById('voice-file-label');
const voiceFileInput = document.getElementById('voice-file');
const clearTtsHistoryBtn = document.getElementById('clear-tts-history');
const ttsStatusSpan = document.getElementById('tts-status');
const queueCountSpan = document.getElementById('queue-count');
const ttsQueueDiv = document.getElementById('tts-queue');
const ttsHistoryDiv = document.getElementById('tts-history');

// Voice controls
voiceSelect.addEventListener('change', (e) => {
  selectedVoice = e.target.value;
});

advancedTtsToggle.addEventListener('change', (e) => {
  advancedTts = e.target.checked;
  if (advancedTts) {
    advancedTtsOptions.style.display = 'flex';
    advancedTtsOptions.style.gap = '10px';
    updateAdvancedTtsUI();
  } else {
    advancedTtsOptions.style.display = 'none';
    voiceFileLabel.style.display = 'none';
  }
});

// Handle advanced TTS mode selection
advancedModelsRadio.addEventListener('change', (e) => {
  if (e.target.checked) {
    advancedTtsMode = 'models';
    updateAdvancedTtsUI();
  }
});

voiceCloneRadio.addEventListener('change', (e) => {
  if (e.target.checked) {
    advancedTtsMode = 'clone';
    updateAdvancedTtsUI();
  }
});

// Handle voice file upload for cloning
voiceFileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    // Store the file for voice cloning
    voiceCloneFile = file;
    console.log('Voice clone file selected:', file.name);
  } else {
    voiceCloneFile = null;
  }
});

function updateAdvancedTtsUI() {
  if (advancedTtsMode === 'clone') {
    voiceFileLabel.style.display = 'flex';
    voiceFileLabel.style.alignItems = 'center';
    voiceFileLabel.style.gap = '5px';
  } else {
    voiceFileLabel.style.display = 'none';
  }
}

// Theme handling
themeSelect.addEventListener('change', (e) => {
  document.documentElement.setAttribute('data-theme', e.target.value);
  localStorage.setItem('selectedTheme', e.target.value);
});

// Load saved theme
const savedTheme = localStorage.getItem('selectedTheme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
themeSelect.value = savedTheme;

// Popout chat functionality
popoutButton.addEventListener('click', () => {
  if (popoutWindow && !popoutWindow.closed) {
    popoutWindow.focus();
    return;
  }

  const popoutContent = createPopoutHTML();
  popoutWindow = window.open('', 'chatPopout', 'width=600,height=800,scrollbars=yes,resizable=yes');
  
  if (popoutWindow) {
    popoutWindow.document.write(popoutContent);
    popoutWindow.document.close();
    
    // Send current theme to popout
    popoutWindow.postMessage({
      type: 'setTheme',
      theme: savedTheme
    }, '*');
    
    // Send current messages to popout
    popoutWindow.postMessage({
      type: 'loadMessages',
      messages: allChatMessages
    }, '*');
    
    // Listen for theme changes in popout
    window.addEventListener('message', (event) => {
      if (event.source === popoutWindow && event.data.type === 'themeChange') {
        document.documentElement.setAttribute('data-theme', event.data.theme);
        themeSelect.value = event.data.theme;
        localStorage.setItem('selectedTheme', event.data.theme);
      }
    });
  }
});

function createPopoutHTML() {
  const currentTheme = themeSelect.value;
  return `<!DOCTYPE html>
<html>
<head>
  <title>Twitch Chat - Pop-out</title>
  <style>
    :root {
      /* Light theme (default) */
      --bg-color: #f0f0f0;
      --container-bg: white;
      --text-color: #333;
      --border-color: #ddd;
      --primary-color: #6441A4;
      --primary-hover: #7454B3;
      --chat-bg: #fff;
      --username-color: #6441A4;
      --bot-username-color: #2ecc71;
      --timestamp-color: #666;
    }

    [data-theme="dark"] {
      --bg-color: #1a1a1a;
      --container-bg: #2d2d2d;
      --text-color: #fff;
      --border-color: #444;
      --primary-color: #9147ff;
      --primary-hover: #a970ff;
      --chat-bg: #1e1e1e;
      --username-color: #9147ff;
      --bot-username-color: #00d4aa;
      --timestamp-color: #aaa;
    }

    [data-theme="purple"] {
      --bg-color: #2d1b69;
      --container-bg: #3d2b79;
      --text-color: #e8e8ff;
      --border-color: #5d4b99;
      --primary-color: #8b5cf6;
      --primary-hover: #a78bfa;
      --chat-bg: #1e1135;
      --username-color: #a78bfa;
      --bot-username-color: #34d399;
      --timestamp-color: #c4b5fd;
    }

    [data-theme="neon"] {
      --bg-color: #0a0a0a;
      --container-bg: #111;
      --text-color: #00ff41;
      --border-color: #00ff41;
      --primary-color: #ff0080;
      --primary-hover: #ff3399;
      --chat-bg: #050505;
      --username-color: #00ffff;
      --bot-username-color: #ffff00;
      --timestamp-color: #00ff41;
    }

    body {
      font-family: system-ui, -apple-system, sans-serif;
      margin: 0;
      padding: 10px;
      background: var(--bg-color);
      color: var(--text-color);
      transition: background-color 0.3s, color 0.3s;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      padding: 10px;
      background: var(--container-bg);
      border-radius: 4px;
      border: 1px solid var(--border-color);
    }

    .theme-selector select {
      padding: 5px;
      background: var(--container-bg);
      color: var(--text-color);
      border: 1px solid var(--border-color);
      border-radius: 4px;
    }

    #popout-chat-box {
      height: calc(100vh - 80px);
      overflow-y: auto;
      border: 1px solid var(--border-color);
      border-radius: 4px;
      padding: 10px;
      background: var(--chat-bg);
    }

    .chat-message {
      padding: 4px 0;
      word-wrap: break-word;
    }

    .username {
      font-weight: bold;
      color: var(--username-color);
    }

    .bot-message .username {
      color: var(--bot-username-color);
    }

    .timestamp {
      color: var(--timestamp-color);
      font-size: 0.8em;
      margin-right: 5px;
    }
  </style>
</head>
<body data-theme="${currentTheme}">
  <div class="header">
    <h3>Twitch Chat</h3>
    <div class="theme-selector">
      <label for="popout-theme-select">Theme:</label>
      <select id="popout-theme-select">
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="purple">Purple</option>
        <option value="neon">Neon</option>
      </select>
    </div>
  </div>
  <div id="popout-chat-box"></div>

  <script>
    let chatMessages = [];
    const chatBox = document.getElementById('popout-chat-box');
    const themeSelect = document.getElementById('popout-theme-select');
    
    themeSelect.value = '${currentTheme}';
    
    themeSelect.addEventListener('change', (e) => {
      document.body.setAttribute('data-theme', e.target.value);
      window.opener.postMessage({
        type: 'themeChange',
        theme: e.target.value
      }, '*');
    });

    window.addEventListener('message', (event) => {
      if (event.data.type === 'newMessage') {
        addChatMessage(event.data.username, event.data.message, event.data.tags);
      } else if (event.data.type === 'loadMessages') {
        chatMessages = event.data.messages;
        renderAllMessages();
      } else if (event.data.type === 'setTheme') {
        document.body.setAttribute('data-theme', event.data.theme);
        themeSelect.value = event.data.theme;
      }
    });

    function addChatMessage(username, message, tags) {
      const messageDiv = document.createElement('div');
      messageDiv.className = 'chat-message';
      if (tags.bot) {
        messageDiv.className += ' bot-message';
      }

      const timestamp = new Date().toLocaleTimeString();
      const timestampSpan = document.createElement('span');
      timestampSpan.className = 'timestamp';
      timestampSpan.textContent = timestamp;
      messageDiv.appendChild(timestampSpan);

      const usernameSpan = document.createElement('span');
      usernameSpan.className = 'username';
      usernameSpan.textContent = username;
      messageDiv.appendChild(usernameSpan);

      const messageText = document.createElement('span');
      messageText.textContent = ': ' + message;
      messageDiv.appendChild(messageText);

      chatBox.appendChild(messageDiv);
      chatBox.scrollTop = chatBox.scrollHeight;

      while (chatBox.children.length > 1000) {
        chatBox.removeChild(chatBox.firstChild);
      }
    }

    function renderAllMessages() {
      chatBox.innerHTML = '';
      chatMessages.forEach(msg => {
        addChatMessage(msg.username, msg.message, msg.tags);
      });
    }
  </script>
</body>
</html>`;
}

function sendMessageToPopout(username, message, tags) {
  if (popoutWindow && !popoutWindow.closed) {
    popoutWindow.postMessage({
      type: 'newMessage',
      username: username,
      message: message,
      tags: tags
    }, '*');
  }
}

// Setup volume control
volumeControl.addEventListener('input', (e) => {
  volume = parseFloat(e.target.value);
});

// Handle bot toggle
botToggle.addEventListener('change', (e) => {
  botEnabled = e.target.checked;
  if (botEnabled) {
    speak("AI bot activated and monitoring chat for responses.");
    // Reset state and start the bot response loop
    isCheckingForResponse = false;
    botResponseCooldown = false;
    messagesQueue = [];
    newMessagesReceived = false;
    isPondering = false;
    checkForBotResponse();
  } else {
    // Reset state when bot is disabled
    isCheckingForResponse = false;
    botResponseCooldown = false;
    messagesQueue = [];
    newMessagesReceived = false;
    isPondering = false;
  }
});

// Handle connect/disconnect
connectButton.addEventListener('click', () => {
  if (client && client.readyState() === 'OPEN') {
    disconnectFromChat();
  } else {
    connectToChat();
  }
});

function connectToChat() {
  const channel = channelInput.value.toLowerCase().trim();
  
  if (!channel) {
    alert('Please enter a channel name');
    return;
  }

  // Create new client using window.tmi.Client
  try {
    client = new window.tmi.Client({
      connection: {
        secure: true,
        reconnect: true
      },
      channels: [channel]
    });

    // Handle connection
    client.connect()
      .then(() => {
        console.log('Successfully connected to Twitch');
        // Show warning about bot functionality
        statusDiv.className = 'status connected';
        statusDiv.innerHTML = `Connected to ${channel}'s chat<br><small style="color: orange;">⚠️ Bot is in read-only mode. To enable bot responses, configure OAuth authentication.</small>`;
      })
      .catch(err => {
        console.error('Error connecting to Twitch:', err);
        statusDiv.className = 'status disconnected';
        statusDiv.textContent = `Connection error: ${err.message}`;
      });

    // Setup event handlers
    client.on('connected', () => {
      connectButton.textContent = 'Disconnect';
    });

    client.on('disconnected', () => {
      statusDiv.className = 'status disconnected';
      statusDiv.textContent = 'Disconnected from chat';
      connectButton.textContent = 'Connect';
    });

    client.on('message', async (channel, tags, message, self) => {
      addChatMessage(tags['display-name'], message, tags);
      
      // Store bot's username when it first speaks
      if (self && !botUsername) {
        botUsername = tags['display-name'];
      }
      
      if (botEnabled && !self) {
        // Don't respond to bot's own messages
        if (botUsername && tags['display-name'] === botUsername) {
          return;
        }
        
        try {
          // Generate a unique identifier for this message
          const messageId = `${tags.id || tags['user-id']}_${Date.now()}_${Math.random()}`;
          
          // Add message to conversation history with user info
          conversationHistory.push({
            role: "user",
            content: `${tags['display-name']}: ${message}`,
            messageId: messageId,
            username: tags['display-name'],
            timestamp: Date.now()
          });
          
          // Keep only last 10 messages for recent context
          if (conversationHistory.length > 10) {
            const oldestMessage = conversationHistory.shift();
            if (oldestMessage.isImportant) {
              longTermMemory.push(oldestMessage);
              if (longTermMemory.length > 20) {
                longTermMemory.shift();
              }
            }
          }
          
          // Add to messages queue and signal new messages
          if (messagesQueue.length < 5) {
            messagesQueue.push({
              username: tags['display-name'],
              message: message,
              messageId: messageId,
              userId: tags['user-id'],
              timestamp: Date.now()
            });
            
            newMessagesReceived = true;
            lastMessageTime = Date.now();
            console.log(`New message queued from ${tags['display-name']}: ${message.substring(0, 50)}...`);
          }
        } catch (error) {
          console.error('Error processing message:', error);
        }
      }
    });
  } catch (error) {
    console.error('Error setting up Twitch client:', error);
    statusDiv.className = 'status disconnected';
    statusDiv.textContent = `Error: ${error.message}`;
  }
}

// Generate bot response using AI
async function generateBotResponse(newMessages) {
  try {
    const context = botContext.value.trim();
    
    // Build the system message with bot context
    let systemMessage = "You are a helpful Twitch chat bot. ";
    if (context) {
      systemMessage += context;
    } else {
      systemMessage += "You are friendly, engaging, and respond naturally to chat messages. Keep responses concise and conversational.";
    }
    
    // Prepare messages for the AI
    const messages = [
      {
        role: "system",
        content: systemMessage
      }
    ];
    
    // Add long-term memory context if available
    if (longTermMemory.length > 0) {
      const memoryContext = longTermMemory.map(msg => msg.content).join('\n');
      messages.push({
        role: "system",
        content: `Previous important interactions: ${memoryContext}`
      });
    }
    
    // Add recent conversation history
    conversationHistory.forEach(msg => {
      messages.push({
        role: msg.role,
        content: msg.content
      });
    });
    
    // Generate response
    const completion = await websim.chat.completions.create({
      messages: messages
    });
    
    return completion.content;
    
  } catch (error) {
    console.error('Error generating bot response:', error);
    return null;
  }
}

// Check if any message in the queue refers to a previously processed message
function isReferringToPreviousMessage(message) {
  // Simple check - see if any usernames from processed messages appear in this new message
  for (const msgId of processedMessageIds) {
    const msgInfo = conversationHistory.find(msg => msg.messageId === msgId);
    if (msgInfo && message.toLowerCase().includes(msgInfo.username.toLowerCase())) {
      return true;
    }
  }
  return false;
}

// Separate function to check if the bot should respond
function checkForBotResponse() {
  if (!botEnabled || isCheckingForResponse) return;
  
  isCheckingForResponse = true;
  console.log('Starting bot response checking loop...');

  const checkLoop = () => {
    if (!botEnabled) {
      console.log('Bot disabled, stopping response loop');
      isCheckingForResponse = false;
      return;
    }

    const now = Date.now();
    const timeElapsed = now - lastMessageTime;
    const responseDelay = Math.random() * 5000 + 7000; // 7-12 seconds as requested
    
    console.log(`Checking for response - Time elapsed: ${timeElapsed}ms, Required: ${responseDelay}ms, Queue: ${messagesQueue.length}, Pondering: ${isPondering}, Cooldown: ${botResponseCooldown}`);
    
    // Check if we should respond
    if (newMessagesReceived && timeElapsed > responseDelay && !isPondering && !botResponseCooldown && messagesQueue.length > 0) {
      console.log('Conditions met for bot response, generating...');
      
      // Get unprocessed messages
      const newMessages = messagesQueue.filter(msg => !processedMessageIds.has(msg.messageId));
      
      if (newMessages.length > 0) {
        isPondering = true;
        botResponseCooldown = true;
        newMessagesReceived = false;
        
        console.log(`Generating response for ${newMessages.length} messages`);
        
        // Generate response with a shorter pondering delay
        const ponderTime = Math.random() * 1000 + 500; // 0.5-1.5 seconds
        setTimeout(() => {
          generateBotResponse(newMessages)
            .then(botResponse => {
              if (botResponse && client && botEnabled) {
                try {
                  const channel = client.getChannels()[0];
                  if (channel) {
                    console.log('Sending bot response:', botResponse.substring(0, 100) + '...');
                    client.say(channel, botResponse)
                      .then(() => {
                        speak(botResponse);
                        
                        // Mark messages as processed
                        newMessages.forEach(msg => {
                          processedMessageIds.add(msg.messageId);
                        });
                        
                        // Add bot's response to conversation history
                        conversationHistory.push({
                          role: "assistant",
                          content: botResponse,
                          timestamp: Date.now()
                        });
                        
                        // Clean up processed messages from queue
                        messagesQueue = messagesQueue.filter(msg => !processedMessageIds.has(msg.messageId));
                        
                        // Shorter cooldown period (10 seconds)
                        setTimeout(() => {
                          botResponseCooldown = false;
                          console.log('Bot response cooldown ended');
                        }, 10000);
                        
                        // Update last message time to prevent immediate re-triggering
                        lastMessageTime = Date.now();
                      })
                      .catch(err => {
                        console.error('Error sending message to channel:', err);
                        
                        // Handle authentication errors gracefully
                        if (err.message && err.message.includes('anonymous')) {
                          console.log('Bot cannot send messages without authentication. Playing TTS only.');
                          statusDiv.innerHTML = statusDiv.innerHTML.replace('<small style="color: orange;">⚠️ Bot is in read-only mode. To enable bot responses, configure OAuth authentication.</small>', 
                            '<small style="color: red;">⚠️ Bot authentication required to send messages. Currently TTS-only mode.</small>');
                          
                          // Still speak the response even if we can't send it to chat
                          speak(botResponse);
                          
                          // Add a visual indicator that this was a bot response (even though not sent)
                          addChatMessage('[BOT Response - Not Sent]', botResponse, { bot: true });
                        }
                        
                        // Mark messages as processed even on error to prevent spam
                        newMessages.forEach(msg => {
                          processedMessageIds.add(msg.messageId);
                        });
                        
                        // Clean up processed messages from queue
                        messagesQueue = messagesQueue.filter(msg => !processedMessageIds.has(msg.messageId));
                        
                        botResponseCooldown = false;
                      });
                  }
                } catch (err) {
                  console.error('Error in bot response handling:', err);
                  botResponseCooldown = false;
                }
              }
              isPondering = false;
            })
            .catch(err => {
              console.error('Error generating response:', err);
              isPondering = false;
              botResponseCooldown = false;
            });
        }, ponderTime);
      } else {
        console.log('No new messages to respond to');
        newMessagesReceived = false;
      }
    }
    
    // Continue checking every 3 seconds
    setTimeout(checkLoop, 3000);
  };
  
  // Start the check loop
  checkLoop();
}

function speak(text) {
  if (!text) return;
  
  // Cancel any ongoing speech if requested to speak something new
  if (isSpeaking) {
    // For websim TTS, we'll need to track and cancel differently
    speechQueue = [];
    isSpeaking = false;
    updateTtsStatus();
  }
  
  try {
    // Split text into sentences
    const sentences = splitIntoSentences(text);
    
    // Create TTS items for each sentence and add to queue
    sentences.forEach(sentence => {
      const ttsItem = {
        id: Date.now() + Math.random(),
        transcript: sentence,
        timestamp: new Date(),
        voice: getCurrentVoiceDescription(),
        status: 'queued'
      };
      speechQueue.push(ttsItem);
    });
    
    // Update UI
    updateTtsQueueUI();
    updateTtsStatus();
    
    // Start processing the speech queue if not already speaking
    if (!isSpeaking) {
      processSpeechQueue();
    }
  } catch (error) {
    console.error('Error with speech synthesis:', error);
  }
}

function getCurrentVoiceDescription() {
  if (advancedTts) {
    if (advancedTtsMode === 'clone' && voiceCloneFile) {
      return `Voice Clone: ${voiceCloneFile.name}`;
    } else if (advancedTtsMode === 'models') {
      return `Advanced: ${selectedVoice}`;
    }
  }
  return `Standard: ${selectedVoice}`;
}

function splitIntoSentences(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }
  
  // Split text into sentences using common sentence endings
  // This regex looks for periods, exclamation marks, or question marks followed by whitespace or end of string
  const sentences = text.split(/[.!?]+(?:\s+|$)/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length > 0);
  
  // If no sentences were found (no punctuation), return the whole text as one sentence
  if (sentences.length === 0) {
    return [text.trim()];
  }
  
  return sentences;
}

// Process the speech queue one sentence at a time using websim TTS
async function processSpeechQueue() {
  if (speechQueue.length === 0) {
    isSpeaking = false;
    currentTtsItem = null;
    updateTtsStatus();
    updateTtsQueueUI();
    return;
  }
  
  isSpeaking = true;
  currentTtsItem = speechQueue.shift();
  currentTtsItem.status = 'playing';
  
  updateTtsStatus();
  updateTtsQueueUI();
  
  try {
    let ttsOptions = {
      text: currentTtsItem.transcript
    };
    
    // Determine which TTS method to use based on advanced TTS settings
    if (advancedTts) {
      if (advancedTtsMode === 'clone' && voiceCloneFile) {
        // Use voice cloning with uploaded file
        // Convert File object to data URL for websim TTS
        const reader = new FileReader();
        const fileDataUrl = await new Promise((resolve, reject) => {
          reader.onload = (e) => resolve(e.target.result);
          reader.onerror = reject;
          reader.readAsDataURL(voiceCloneFile);
        });
        ttsOptions.voice_sample = fileDataUrl;
      } else if (advancedTtsMode === 'models') {
        // Use advanced TTS models
        ttsOptions.voice = selectedVoice;
        ttsOptions.advanced = true;
      } else {
        // Fallback to regular TTS if advanced settings are incomplete
        ttsOptions.voice = selectedVoice;
      }
    } else {
      // Use standard TTS with selected voice
      ttsOptions.voice = selectedVoice;
    }
    
    const result = await websim.textToSpeech(ttsOptions);
    currentTtsItem.audioUrl = result.url;
    
    // Create audio element and play
    const audio = new Audio(result.url);
    audio.volume = volume;
    
    audio.onended = () => {
      // Move completed item to history
      currentTtsItem.status = 'completed';
      ttsHistory.unshift(currentTtsItem);
      
      // Keep history manageable (max 50 items)
      if (ttsHistory.length > 50) {
        ttsHistory.pop();
      }
      
      updateTtsHistoryUI();
      processSpeechQueue();
    };
    
    audio.onerror = (error) => {
      console.error('TTS audio error:', error);
      currentTtsItem.status = 'error';
      ttsHistory.unshift(currentTtsItem);
      updateTtsHistoryUI();
      processSpeechQueue();
    };
    
    await audio.play();
    
  } catch (error) {
    console.error('TTS generation error:', error);
    // Fall back to browser speech synthesis for this sentence
    fallbackToBuiltInTTS(currentTtsItem.transcript);
  }
}

// Fallback to built-in browser TTS if websim TTS fails
function fallbackToBuiltInTTS(sentence) {
  if (!('speechSynthesis' in window)) {
    currentTtsItem.status = 'error';
    ttsHistory.unshift(currentTtsItem);
    updateTtsHistoryUI();
    processSpeechQueue();
    return;
  }
  
  const utterance = new SpeechSynthesisUtterance(sentence);
  utterance.volume = volume;
  
  utterance.onend = () => {
    currentTtsItem.status = 'completed';
    currentTtsItem.voice += ' (Fallback)';
    ttsHistory.unshift(currentTtsItem);
    updateTtsHistoryUI();
    processSpeechQueue();
  };
  
  utterance.onerror = (error) => {
    console.error('Fallback TTS error:', error);
    currentTtsItem.status = 'error';
    ttsHistory.unshift(currentTtsItem);
    updateTtsHistoryUI();
    processSpeechQueue();
  };
  
  speechSynthesis.speak(utterance);
}

function updateTtsStatus() {
  if (isSpeaking && currentTtsItem) {
    ttsStatusSpan.textContent = 'Playing';
    ttsStatusSpan.className = 'playing';
  } else {
    ttsStatusSpan.textContent = 'Idle';
    ttsStatusSpan.className = 'idle';
  }
}

function updateTtsQueueUI() {
  queueCountSpan.textContent = speechQueue.length;
  ttsQueueDiv.innerHTML = '';
  
  // Show currently playing item first if exists
  if (currentTtsItem && currentTtsItem.status === 'playing') {
    const itemDiv = createTtsItemElement(currentTtsItem, true);
    ttsQueueDiv.appendChild(itemDiv);
  }
  
  // Show queued items
  speechQueue.forEach(item => {
    const itemDiv = createTtsItemElement(item, false);
    ttsQueueDiv.appendChild(itemDiv);
  });
}

function updateTtsHistoryUI() {
  ttsHistoryDiv.innerHTML = '';
  
  ttsHistory.forEach(item => {
    const itemDiv = createTtsItemElement(item, false);
    ttsHistoryDiv.appendChild(itemDiv);
  });
}

function createTtsItemElement(item, isCurrentlyPlaying) {
  const itemDiv = document.createElement('div');
  itemDiv.className = 'tts-item';
  
  if (isCurrentlyPlaying) {
    itemDiv.classList.add('current-playing');
  }
  
  const transcriptDiv = document.createElement('div');
  transcriptDiv.className = 'tts-transcript';
  transcriptDiv.textContent = item.transcript;
  
  const metaDiv = document.createElement('div');
  metaDiv.className = 'tts-meta';
  
  const timestampDiv = document.createElement('div');
  timestampDiv.className = 'tts-timestamp';
  timestampDiv.textContent = item.timestamp.toLocaleTimeString();
  
  const voiceDiv = document.createElement('div');
  voiceDiv.className = 'tts-voice';
  voiceDiv.textContent = item.voice;
  
  metaDiv.appendChild(timestampDiv);
  metaDiv.appendChild(voiceDiv);
  
  // Add status for completed items
  if (item.status === 'error') {
    const statusDiv = document.createElement('div');
    statusDiv.style.color = '#dc3545';
    statusDiv.textContent = 'Error';
    metaDiv.appendChild(statusDiv);
  }
  
  itemDiv.appendChild(transcriptDiv);
  itemDiv.appendChild(metaDiv);
  
  return itemDiv;
}

// Handle stop speech button
stopSpeechButton.addEventListener('click', () => {
  // Stop websim TTS by clearing queue and stopping current audio
  speechQueue = [];
  isSpeaking = false;
  
  if (currentTtsItem) {
    currentTtsItem.status = 'cancelled';
    ttsHistory.unshift(currentTtsItem);
    currentTtsItem = null;
  }
  
  // Also stop any fallback speech synthesis
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  
  // Stop any currently playing audio elements
  const audioElements = document.querySelectorAll('audio');
  audioElements.forEach(audio => {
    audio.pause();
    audio.currentTime = 0;
  });
  
  updateTtsStatus();
  updateTtsQueueUI();
  updateTtsHistoryUI();
  
  console.log('All speech stopped');
});

function disconnectFromChat() {
  if (client) {
    try {
      // Cancel any ongoing speech when disconnecting
      if (isSpeaking) {
        speechSynthesis.cancel();
        isSpeaking = false;
        speechQueue = [];
      }
      
      client.disconnect()
        .then(() => {
          console.log('Successfully disconnected from Twitch');
          client = null;
        })
        .catch(err => {
          console.error('Error disconnecting from Twitch:', err);
        });
    } catch (error) {
      console.error('Error during disconnect:', error);
      client = null;
    }
  }
}

function addChatMessage(username, message, tags) {
  try {
    // Store message for popout
    allChatMessages.push({ username, message, tags });
    
    // Keep only last 1000 messages
    if (allChatMessages.length > 1000) {
      allChatMessages.shift();
    }
    
    // Send to popout if open
    sendMessageToPopout(username, message, tags);

    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    if (tags.bot) {
      messageDiv.className += ' bot-message';
    }

    // Add timestamp
    const timestamp = new Date().toLocaleTimeString();
    const timestampSpan = document.createElement('span');
    timestampSpan.className = 'timestamp';
    timestampSpan.textContent = timestamp;
    messageDiv.appendChild(timestampSpan);

    // Add username
    const usernameSpan = document.createElement('span');
    usernameSpan.className = 'username';
    usernameSpan.textContent = username;
    messageDiv.appendChild(usernameSpan);

    // Add message
    const messageText = document.createElement('span');
    messageText.textContent = `: ${message}`;
    messageDiv.appendChild(messageText);

    // Add to chat box and scroll to bottom
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    // Limit messages to prevent memory issues
    while (chatBox.children.length > 500) {
      chatBox.removeChild(chatBox.firstChild);
    }
  } catch (error) {
    console.error('Error adding chat message to UI:', error);
  }
}

// Handle Enter key in input
channelInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    connectButton.click();
  }
});

// Clear TTS history
clearTtsHistoryBtn.addEventListener('click', () => {
  ttsHistory = [];
  updateTtsHistoryUI();
});

// Global error handler for unhandled promise rejections
window.addEventListener('unhandledrejection', function(event) {
  console.error('Unhandled promise rejection:', event.reason);
});