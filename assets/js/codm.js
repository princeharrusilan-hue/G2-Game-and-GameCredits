let selectedPackage = "";
let selectedPrice = 0;
let currentOrderTotal = 0;
let selectedCheckoutMethod = 'wallet';

const GAME_NAME = "Call of Duty Mobile";
const PAYMENT = "GCash";

const DISCOUNT_RATE = 0;
const CASHBACK_RATE = 0.05;



const uidInput =
document.getElementById("uid");


const emailInput =
document.getElementById("email");


const packageCards =
document.querySelectorAll(".package-card");


const proceedBtn =
document.getElementById("proceedBtn");


const overlay =
document.querySelector(".confirmation-overlay");


const confirmBtn =
document.querySelector(".confirm-btn");


const toast =
document.querySelector(".toast");



const summaryUID =
document.getElementById("summaryUID");


const summaryEmail =
document.getElementById("summaryEmail");


const summaryPackage =
document.getElementById("summaryPackage");


const summaryPayment =
document.getElementById("summaryPayment");


const summaryOriginal =
document.getElementById("summaryOriginal");


const summaryDiscount =
document.getElementById("summaryDiscount");


const summaryAmount =
document.getElementById("summaryAmount");


const summaryCashback =
document.getElementById("summaryCashback");





uidInput.addEventListener("input",()=>{


    uidInput.value =
    uidInput.value.replace(/[^0-9]/g,"");


});









function getPrice(card){


    return Number(

        card.querySelector("p")
        .textContent
        .replace(/[₱,]/g,"")

    );


}









function getPackageName(card){


    return card
    .querySelector("h3")
    .textContent
    .trim();


}











packageCards.forEach(card=>{


    card.addEventListener("click",()=>{


        packageCards.forEach(item=>{

            item.classList.remove("active");

        });



        card.classList.add("active");



        selectedPackage =
        getPackageName(card);



        selectedPrice =
        getPrice(card);



    });


});











function showToast(message){


    if(!toast) return;



    toast.innerHTML = `

    <h4>Notice</h4>

    <p>${message}</p>

    `;



    toast.classList.add("show");



    setTimeout(()=>{


        toast.classList.remove("show");


    },3000);



}











function getDiscount(){


    return selectedPrice * DISCOUNT_RATE;


}










function getFinalAmount(){


    return selectedPrice - getDiscount();


}











function getCashback(){


    return getFinalAmount() * CASHBACK_RATE;


}











function getPromoSlot(){


    let promoCount =
    Number(
        localStorage.getItem(
            "codmPromoCount"
        )
    ) || 0;



    if(promoCount < 10){


        promoCount++;



        localStorage.setItem(

            "codmPromoCount",

            promoCount

        );



        return {

            slot:"#"+promoCount,

            status:"Qualified"

        };


    }



    return {


        slot:"No Promo",

        status:"Promo Limit Reached"


    };



}












function updateConfirmation(){



    summaryUID.textContent =

    uidInput.value.trim();






    summaryEmail.textContent =

    emailInput.value.trim()

    ||

    "No Email";






    summaryPackage.textContent =

    selectedPackage;







    summaryPayment.textContent =

    PAYMENT;







    summaryOriginal.textContent =

    "₱" +

    selectedPrice.toFixed(2);







    summaryDiscount.textContent =

    "₱" +

    getDiscount().toFixed(2);







    summaryAmount.textContent =

    "₱" +

    getFinalAmount().toFixed(2);







    summaryCashback.textContent =

    "₱" +

    getCashback().toFixed(2);



}












function validateForm(){



    let uid =

    uidInput.value.trim();




    let email =

    emailInput.value.trim();








    if(uid === "" && selectedPackage === ""){


        showToast(
        "Please enter CODM UID and select package."
        );


        return false;


    }







    if(uid === ""){


        showToast(
        "Please enter your CODM UID."
        );


        return false;


    }







    if(selectedPackage === ""){


        showToast(
        "Please select a package."
        );


        return false;


    }








    if(!/^[0-9]+$/.test(uid)){


        showToast(
        "CODM UID must contain numbers only."
        );


        return false;


    }








    if(email !== ""){


        let emailPattern =

        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;




        if(!emailPattern.test(email)){


            showToast(
            "Please enter valid email address."
            );


            return false;


        }


    }





    return true;


}












function selectCheckoutMethod(method) {
  selectedCheckoutMethod = method;
  document.getElementById('walletMethodBtn').classList.toggle('active', method === 'wallet');
  document.getElementById('walletCheckoutInfo').classList.toggle('d-none', method !== 'wallet');
  document.getElementById('checkoutMessage').textContent = '';
  document.getElementById('checkoutMessage').classList.remove('text-danger');
}

function openCheckout() {
  const finalAmount = getFinalAmount();
  currentOrderTotal = finalAmount;
  document.getElementById('checkoutTotal').textContent = '₱' + finalAmount.toFixed(2);
  selectCheckoutMethod('wallet');
  new bootstrap.Modal(document.getElementById('checkoutModal')).show();
}

function confirmCheckout() {
  const fd = new FormData();
  fd.append('action', 'topup');
  fd.append('game_name', GAME_NAME);
  fd.append('uid', uidInput.value.trim());
  fd.append('email', emailInput.value.trim() || '');
  fd.append('item_name', selectedPackage);
  fd.append('original_amount', selectedPrice);
  fd.append('discount_amount', getDiscount());
  fd.append('final_amount', getFinalAmount());
  fd.append('payment_method', 'wallet');

  fetch('../features/credit_shop/topup.php', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        bootstrap.Modal.getInstance(document.getElementById('checkoutModal')).hide();
        const successMessage = selectedCheckoutMethod === 'wallet'
          ? `Top Up #${d.order_id} placed. Total: ₱${parseFloat(d.total).toFixed(2)}. Cashback earned: ₱${parseFloat(d.cashback || 0).toFixed(2)}.`
          : `Top Up #${d.order_id} submitted and is pending admin approval.`;
        showToast(successMessage);
        setTimeout(() => {
          window.location.href = 'credit-shop.html';
        }, 2000);
      } else {
        document.getElementById('checkoutMessage').textContent = d.error || 'Checkout failed.';
        document.getElementById('checkoutMessage').classList.add('text-danger');
      }
    })
    .catch(err => {
      console.error(err);
      document.getElementById('checkoutMessage').textContent = 'Network error. Please try again.';
      document.getElementById('checkoutMessage').classList.add('text-danger');
    });
}







proceedBtn.addEventListener(
'click',
()=>{
    if(validateForm()){
        openCheckout();
    }
});










confirmBtn.addEventListener(
"click",
()=>{


    saveOrder();


});









overlay.addEventListener(
"click",
(e)=>{


    if(e.target === overlay){


        overlay.classList.remove("active");


    }


});