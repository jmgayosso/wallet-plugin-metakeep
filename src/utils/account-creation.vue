<template>
<div>
  <div class="cModal" v-if="showModal == true">
    <div class="cModal-content">
        <p class="cTitle" v-if="isLoading == false && isSuccess == false">{{ chainName }} Account creation</p>
        <div v-if="isLoading == false && isSuccess == false">
          <label for="accountName" class="label">{{ chainName }} account name</label>
          <br>
          <div class="cInputRow">
            <input
              v-model="telosAccountName"
              id="accountName"
              :class="inputAccountNameClass"
              autocomplete="off"
              :maxlength="maxInputLength"
              @input="toLowerCase"
            >
            <div class="cSuffixPill" v-show="hasSuffix" data-suffix="pill">{{ accountNameSuffix }}</div>
          </div>
          <div class="cSuffixHint" v-show="hasSuffix">
            <span class="cSuffixText">The suffix will be appended to the account name.</span>
          </div>
            <p class="cFinalName" v-if="telosAccountName || hasSuffix">This account will be created: <strong>{{ fullAccountName }}</strong></p>
          <br/>
          <p class="cErrorLabel" v-if="errorMessage"> {{ errorMessage }}</p>
          <p class="cErrorLabel" v-if="!isValidAccountName && telosAccountName">
            <span v-if="hasSuffix">Use lowercase letters, digits 1-5 or dot (.), max 12 chars including suffix.</span>
            <span v-else>The account must contain exactly 12 characters: lowercase letters, digits 1-5 or a dot (.).</span>
          </p>
          <br>
          <div class="cButtonsContainer">
            <button class="cButton cancelButton" @click="closeModal">Cancel</button>
            <button
                :class="['cButton', 'approveButton', { 'disabled': !isValidAccountName }]"
                @click="createAccount"
            >Create account</button>
          </div>
       
        </div>
        <div v-else-if="isLoading" class="cCenter-container">
          <div>
            <div class="cRow ">
              <div class="cCenter-container">
                <p>Wait a moment</p>
              </div>
            </div>
            <div class="cRow">
              <div class="cCenter-container">
                <div class="cSpinner "></div>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="cCenter-container">
          <div class="cSuccess">
            <div class="checkmark-circle">
              <div class="checkmark"></div>
            </div>
            <p class="cSuccessTitle">{{ chainName }} account created</p>
            <p class="cSuccessName">{{ fullAccountName }}</p>
          </div>
        </div>

  </div>
</div>
</div>
</template>

<script setup>
import { onMounted, ref, defineProps, computed } from 'vue'
const props = defineProps(['onCancel', 'onCreateAccount', 'executeRecaptchaRequest', 'publicKey', 'accountCreationEndpoint', 'chainName', 'accountNameSuffix'])

const showModal = ref(false)
const isLoading = ref(false)
const isSuccess = ref(false)
const telosAccountName = ref(undefined)
const errorMessage = ref(undefined)
const recaptchaToken = ref(undefined)

const accountCreationEndpoint = props.accountCreationEndpoint
const accountNameSuffix = computed(() => (props.accountNameSuffix ?? '').toString().trim())
const hasSuffix = computed(() => accountNameSuffix.value.length > 0)
const fullAccountName = computed(() => `${(telosAccountName.value || '').toLowerCase()}${accountNameSuffix.value.toLowerCase()}`)
const maxInputLength = computed(() => Math.max(0, 12 - accountNameSuffix.value.length))

onMounted(() => {
    showModal.value = true
})

const toLowerCase = () => {
  if (typeof telosAccountName.value === 'string') {
    const limited = telosAccountName.value.slice(0, maxInputLength.value)
    telosAccountName.value = limited.toLowerCase()
  }
}

const inputAccountNameClass = computed(() => {
    if (telosAccountName.value === undefined) {
        return 'cInput'
    }

    const totalLength = fullAccountName.value.length
    const formatOk = /^([a-z]|[1-5]|[.])+$/.test(fullAccountName.value)
    const isValidFormat = hasSuffix.value
        ? formatOk && totalLength <= 12
        : formatOk && totalLength === 12
    const inputClass = isValidFormat ? 'cInput' : 'cInput cInput-invalid'
    return inputClass
})

const isValidAccountName = computed(() => {
  if (!telosAccountName.value) return false
  const totalLength = fullAccountName.value.length
  const formatOk = /^([a-z]|[1-5]|[.])+$/.test(fullAccountName.value)
  if (!formatOk) return false
  return hasSuffix.value ? totalLength <= 12 : totalLength === 12
})

const closeModal = () => {
    showModal.value = false
    isSuccess.value = false
    errorMessage.value = undefined
    props.onCancel()
}

async function createAccount () {
    try {
      if (!isValidAccountName.value) return

        const finalAccountName = fullAccountName.value
        const isValidAccount = await validateAccountName(finalAccountName) === true
        if (isValidAccount) {
            isLoading.value = true
            recaptchaToken.value = await props.executeRecaptchaRequest()

            const endpointURL = `${accountCreationEndpoint}/recaptchaCreate`

            const response = await fetch(endpointURL, {
              method: 'POST',
              headers: {
                "Content-Type": 'application/json'
              },
              body: JSON.stringify(
                {
                  recaptchaResponse: recaptchaToken.value,
                  accountName: finalAccountName,
                  ownerKey: props.publicKey,
                  activeKey: props.publicKey
                }
              )
            })

            // const response = {
            //   status: 200,
            // }

            if (response.status === 400 || response.status === 500 || response.status === 403) {
                const reader = response.body.getReader();
                const responseBody = await reader.read();
                errorMessage.value = new TextDecoder().decode(responseBody.value);
                isLoading.value = false
                return false
            }

            isLoading.value = false
            isSuccess.value = true
            setTimeout(() => {
              props.onCreateAccount(finalAccountName)
              showModal.value = false
              isSuccess.value = false
            }, 1000)
        }
    } catch (e) {
        errorMessage.value = e.message || e
        isLoading.value = false
    }

}

// Validate if account name is available
async function validateAccountName (finalAccountName = fullAccountName.value) {
    try {
        errorMessage.value = undefined
      const endpointURL = `${accountCreationEndpoint}/accounts/${finalAccountName}`
        isLoading.value = true
        const response = await fetch(endpointURL, {
            headers: {
                "Content-Type": "application/json"
            }
        })
        if (response.status === 400) {
            const reader = response.body.getReader();
            const responseBody = await reader.read();
            errorMessage.value = new TextDecoder().decode(responseBody.value);
            return false
        }
        return true
    } catch (e) {
        errorMessage.value = e.message || e
    } finally {
        isLoading.value = false
    }
    return false
}
</script>
