const chatBox = document.getElementById("chatBox");
const chatIcon = document.getElementById("chatIcon");
const chatBody = document.getElementById("chatBody");
const mainOptions = document.getElementById("mainOptions");
const seededContent = document.getElementById("seededContent");
const messages = document.getElementById("messages");
const pageTitle = document.getElementById("pageTitle");
const backBtn = document.getElementById("backBtn");
const userInput = document.getElementById("userInput");
const chatFooter = document.querySelector(".chat-footer");
const chatMenu = document.getElementById("chatMenu");

let navigationStack = [];
let currentNode = null;
let currentTitle = "";
let isSeedMode = false;
let manualChatMode = false;

chatIcon.addEventListener("click",function() {
    toggleChat();

});

function toggleChat() {
    chatBox.classList.toggle("show");

    if(chatBox.classList.contains("show")) {
        showIntro();
        showMainOptions();
        showInput();

    }

    scrollToBottom();

}

function scrollToBottom() {
    setTimeout(()=> {
        if(chatBody) {
            chatBody.scrollTop = chatBody.scrollHeight;

        }

    },100);

}

function showIntro() {
    if(pageTitle) {
        pageTitle.style.display="block";
        pageTitle.textContent =
        "Please type your concern below or choose an option to continue.";

    }

}

function hideIntro() {
    if(pageTitle) {
        pageTitle.style.display="none";

    }

}

function showInput() {
    if(chatFooter){
        chatFooter.style.display="flex";

    }

    if(userInput) {
        userInput.disabled=false;

    }

}

function hideInput() { 
    if(chatFooter) {
        chatFooter.style.display="none";

    }

}

function showBack() { 
    if(backBtn) {
        backBtn.style.display="block";

    }

}


function hideBack() {
    if(backBtn) {
        backBtn.style.display="none";

    }

}


function showMainOptions() {

    if(!mainOptions){
        return;
    }

    mainOptions.innerHTML="";

    Object.keys(chatTree).forEach(category=>{

        const card=document.createElement("div");

        card.className="option-card";

        card.innerHTML=`
            <span>${category}</span>
            <span>›</span>
        `;

        card.addEventListener("click",()=>{

            showCategory(category);

        });

        mainOptions.appendChild(card);

    });

    mainOptions.style.display="flex";

}

function hideMainOptions() {
    if(mainOptions) {
        mainOptions.style.display="none";

    }

}

function clearSeeded() {
    if(seededContent) {
        seededContent.innerHTML="";
        seededContent.style.display="none";

    }

}

function clearMessages() {
    if(messages) {
        messages.innerHTML="";

    }

}

function clearChat() {
    clearSeeded();
    clearMessages();

}

function enableSeedMode() {
    isSeedMode=true;
    manualChatMode=false;

    hideInput();

    if(userInput) {
        userInput.disabled=true;

    }

}

function enableManualMode() {
    isSeedMode=false;
    manualChatMode=true;

    clearSeeded();
    hideMainOptions();
    hideIntro();
    showInput();

    if(userInput) {
        userInput.disabled=false;
        userInput.focus();

    }

    showBack();

}

function resetChat() {
    navigationStack=[];
    currentNode=null;
    currentTitle="";
    isSeedMode=false;
    manualChatMode=false;

    clearChat();
    showMainOptions();
    showIntro();
    showInput();

    if(userInput) {
        userInput.value="";
        userInput.disabled=false;

    }

    hideBack();
    scrollToBottom();

}

function returnToMain() {
    resetChat();
    closeMenu();

}

function toggleMenu() {
    if(chatMenu) {
        chatMenu.classList.toggle("show");

    }

}

function closeMenu() {
    if(chatMenu) {
        chatMenu.classList.remove("show");

    }

}

function newChat() {
    resetChat();
    closeMenu();

}

document.addEventListener("click",function(e) {
    if(
        chatMenu &&
        !e.target.closest(".menu-container")

    ){
        closeMenu();

    }

});

function showCategory(category) {
    if(!chatTree[category]) {
        return;

    }

    navigationStack=[];
    currentNode=chatTree[category];
    currentTitle=category;

    enableSeedMode();
    hideMainOptions();
    hideIntro();
    showBack();
    renderSeed(

        currentTitle,
        currentNode

    );

}

function renderSeed(title,node) {
    seededContent.style.display="flex";
    seededContent.innerHTML="";
    
    const titleElement=document.createElement("div");
    titleElement.className="seed-title";
    titleElement.textContent=title;
    
    seededContent.appendChild(titleElement);
    Object.entries(node).forEach(([key,item])=>{

        const card=document.createElement("div");

        card.className="seed-card";
        card.innerHTML=`
            <span>${key}</span>
            <span>›</span>

        `;

        card.addEventListener("click",()=>{

            openSeed(

                key,

                item

            );

        });

        seededContent.appendChild(card);

    });

    scrollToBottom();

}

function openSeed(title,node) {
    if(!node) {
        return;

    }

    navigationStack.push( {
        title:currentTitle,
        node:currentNode

    });

    currentTitle=title;
    currentNode=node;

    if(node.answer) {
        showAnswer( 

            title,
            node.answer

        );

        return;

    }

    renderSeed(

        title,
        node

    );

}

function showAnswer(title,answer){
    seededContent.style.display="flex";
    seededContent.innerHTML=`

        <div class="seed-title">
            ${title}
        </div>

        <div class="seed-answer">
            ${answer}
        </div>

    `;

    showBack();
    scrollToBottom();

}

function goBack() {

    if(navigationStack.length===0) {
 
        resetChat();
        return;

    }

    const previous=navigationStack.pop();
    currentTitle=previous.title;
    currentNode=previous.node;
    renderSeed(

        currentTitle,
        currentNode

    );

}

function addMessage(text,type) {
    const message=document.createElement("div");

    message.className="message "+type+"-message";
    message.textContent=text;

    messages.appendChild(message);
    scrollToBottom();

}

function showTyping() {
    const typing=document.createElement("div");
    typing.className="message bot-message typing";
    typing.id="typing";
    typing.innerHTML=`

        <span></span>
        <span></span>
        <span></span>

    `;

    messages.appendChild(typing);

    scrollToBottom();

}

function removeTyping() {
    const typing=document.getElementById("typing");

    if(typing) {
        typing.remove();

    }

}

function sendMessage() {
    const text=userInput.value.trim();

    if(text==="") {
        return;

    }

    enableManualMode();
    addMessage(
        text,
        "user"
    );

    userInput.value="";

    showTyping();

    setTimeout(()=>{
        removeTyping();

        const reply=getBotReply(text);

        addMessage(

            reply,

            "bot"

        );

    },700);

}

userInput.addEventListener("input",function() {
    if(userInput.value.trim()!==""){
        enableManualMode();

    }

});

userInput.addEventListener("keypress",function(e) {
    if(e.key==="Enter") {
        e.preventDefault();
        sendMessage();

    }

});

const sendButton=document.getElementById("sendBtn");

if(sendButton) {
    sendButton.addEventListener("click",function() {

        sendMessage();

    });

}

function getBotReply(message) {
    const msg=message.toLowerCase();

    if(
        msg.includes("hi") ||
        msg.includes("hello") ||
        msg.includes("hey") ||
        msg.includes("hullo")

    ){

        return "Hello! Welcome to G2 Support. How can I assist you today?";

    }

    if(
        msg.includes("kumusta") ||
        msg.includes("kamusta") ||
        msg.includes("how are you")

    ){

        return "I'm doing great! I'm here to help with your G2 Support concerns.";

    }

    if(
        msg.includes("who are you") ||
        msg.includes("what are you") ||
        msg.includes("your name")

    ){

        return "I'm G2 Support Assistant, a virtual assistant that helps with game information, top-ups, payments, orders, accounts, and technical support.";

    }

    if(
        msg.includes("what can you do") ||
        msg.includes("how can you help") ||
        msg.includes("help")

    ){

        return "I can help you with Game Information, All Questions, Top Up concerns, Payments, Orders, Accounts, and Technical Support.";

    }

    if(
        msg.includes("thank") ||
        msg.includes("thanks")

    ){

        return "You're welcome! Feel free to ask if you need more assistance.";

    }

    if(
        msg.includes("bye") ||
        msg.includes("goodbye") ||
        msg.includes("see you") ||
        msg.includes("exit") ||
        msg.includes("quit")

    ){

        return "Thank you for using G2 Support! Have a great day.";

    }

    if(
        msg.includes("top up") ||
        msg.includes("topup") ||
        msg.includes("top-up")

    ){

        return "To top up, select your game, enter your Game ID, choose your amount, and complete your GCash payment.";

    }

    if(
        msg.includes("payment") ||
        msg.includes("gcash") ||
        msg.includes("pay")

    ){

        return "G2 Support currently accepts GCash as the available payment method.";

    }

    if(
        msg.includes("order") ||
        msg.includes("track")

    ){

        return "You can check your order status using your Order ID after payment confirmation.";

    }

    if(
        msg.includes("account") ||
        msg.includes("login") ||
        msg.includes("password")

    ){

        return "For account concerns, check your login details or use the password recovery option.";

    }

    if(
        msg.includes("lag") ||
        msg.includes("slow") ||
        msg.includes("loading")

    ){

        return "Try restarting the game, checking your internet connection, and closing unnecessary applications.";

    }

    return "I'm sorry, I don't have enough information about that concern yet. Please choose an available category or ask about Game Information, Top Up, Payments, Orders, Accounts, or Technical Support.";

}

const chatTree = {

    "All Questions": {

        "Top Up Questions": {

            "How do I top up?": {
                answer: "Select your game, enter your Game ID, choose your desired amount, and complete your GCash payment."
            },

            "Top up not received": {
                answer: "Please wait a few minutes. If your top up is still missing, provide your Order ID and payment receipt."
            },

            "Wrong Game ID": {
                answer: "Contact support immediately and provide your transaction details for verification."
            }

        },

        "Payment Questions": {

            "How do I pay?": {
                answer: "G2 Support currently accepts GCash as the available payment method."
            },

            "Payment failed": {
                answer: "Check your GCash balance, internet connection, and transaction status before trying again."
            },

            "Charged but no order": {
                answer: "Keep your payment receipt and Order ID, then contact support for verification."
            }

        },

        "Order Questions": {

            "Track my order": {
                answer: "Use your Order ID to check your order status after payment confirmation."
            },

            "Order delayed": {
                answer: "Some transactions may require verification. Please wait and check again."
            }

        },

        "Account Questions": {

    "Forgot password": {
        answer: "Use the Forgot Password option to recover your account."
    },

    "Login problem": {
        answer: "Check your username and password before trying again. Make sure your account credentials are correct."
    },

    "Sign Up Problem": {
        answer: "If you are having trouble creating an account, check your internet connection, verify your email details, and make sure all required information is complete."
    },

    "Connect Account to Other Devices": {
        answer: "To connect your account to another device, log in using the same account credentials and make sure your account is properly linked before switching devices."
    }
}

    },

    "Game Information": {

        "Mobile Legends": {

            "About Mobile Legends": {
                answer: "Mobile Legends: Bang Bang is a 5v5 multiplayer online battle arena game developed by MOONTON."
            },

            "How to Top Up": {
                answer: "Enter your User ID and Zone ID, choose a diamond package, and complete your payment."
            },

            "What are Diamonds?": {
                answer: "Diamonds are the premium currency used to buy heroes, skins, and other items."
            }

        },

        "Free Fire": {

            "About Free Fire": {
                answer: "Free Fire is a battle royale game developed by Garena."
            },

            "How to Top Up": {
                answer: "Enter your Free Fire UID, select a diamond package, and complete your payment."
            },

            "What are Diamonds?": {
                answer: "Diamonds are the premium currency used for characters, bundles, and items."
            }

        },

        "Call of Duty: Mobile": {

            "About Call of Duty: Mobile": {
                answer: "Call of Duty: Mobile is a first-person shooter with multiplayer and battle royale modes."
            },

            "How to Top Up": {
                answer: "Enter your Player ID, choose CP, and complete your payment."
            },

            "What is CP?": {
                answer: "CP or COD Points are used to purchase premium items."
            }

        },

        "PUBG Mobile": {

            "About PUBG Mobile": {
                answer: "PUBG Mobile is a battle royale game where players compete to survive."
            },

            "How to Top Up": {
                answer: "Enter your Character ID, select UC, and complete your payment."
            },

            "What is UC?": {
                answer: "UC is PUBG Mobile's premium currency used for items and Royale Pass."
            }

        },

        "Valorant": {

            "About Valorant": {
                answer: "Valorant is a 5v5 tactical shooter developed by Riot Games."
            },

            "How to Top Up": {
                answer: "Purchase Valorant Points using your Riot Account."
            },

            "What are Valorant Points?": {
                answer: "Valorant Points are used to buy skins, bundles, and Battle Pass."
            }

        }

    },

    "Technical Support": {

        "Game Lag": {

            "Possible Causes": {
                answer: "Lag can happen because of slow internet, high graphics settings, or background applications."
            },

            "Solution": {
                answer: "Restart the game, check your internet connection, and close unnecessary applications."
            }

        },

        "Loading Problem": {

            "Game Stuck Loading": {
                answer: "Clear cache, restart the application, and check your connection."
            }

        },

        "Connection Error": {

            "Network Issue": {
                answer: "Try switching between Wi-Fi and mobile data, then restart the game."
            }

        }

    },

    "Exclusive Deals": {

        "Limited-Time Promotions": {

            "Discount Offers": {
                answer: "Enjoy special discounts on selected games, items, and services available for a limited time only."
            },

            "Seasonal Sale": {
                answer: "Check out our seasonal promotions and grab exclusive deals during special events and celebrations."
            }

        },

        "Game Bundles": {

            "Bundle Deals": {
                answer: "Save more by purchasing game bundles that include multiple items, bonuses, or premium content."
            },

            "Starter Packs": {
                answer: "New players can get starter packs with useful items and exclusive rewards to begin their gaming journey."
            }

        },

        "Rewards and Bonuses": {

            "Membership Rewards": {
                answer: "Earn exclusive rewards, discounts, and special benefits through our loyalty programs."
            },

            "Bonus Offers": {
                answer: "Get additional bonuses such as free items, bonus credits, or extra rewards from selected promotions."
            }

        },

        "Special Events": {

            "Event Promotions": {
                answer: "Participate in special events to unlock limited-time rewards, discounts, and exclusive content."
            },

            "Giveaways": {
                answer: "Join our giveaways and special campaigns for a chance to receive free rewards and exciting prizes."
            }

        }

    }

};

window.addEventListener("load",function(){

    navigationStack=[];
    currentNode=null;
    currentTitle="";
    isSeedMode=false;
    manualChatMode=false;

    clearSeeded();
    clearMessages();
    showMainOptions();
    showIntro();
    showInput();
    hideBack();

    if(userInput) {
        userInput.value="";
        userInput.disabled=false;

    }

    if(chatMenu) {
        chatMenu.classList.remove("show");

    }

    if(chatBox) {
        chatBox.classList.remove("show");

    }

});