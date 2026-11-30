<script setup lang="ts">
import { ref } from 'vue'
import type { CreateReservationDto } from './dtos/CreateReservationDto'
import { createReservation } from '../services/createReservationService'
import { RoomType } from "../components/enums/RoomType";

const roomType = ref<RoomType | ''>('')
const startOfReservation = ref('')
const endOfReservation = ref('')
const members = ref(1)
const earlyCheckIn = ref(false)
const lateCheckOut = ref(false)

const errorMessage = ref('')
const successMessage = ref('')
const isSubmitting = ref(false)

 

async function reserveRoom(){

    errorMessage.value = ''
    successMessage.value = ''

    if(!roomType.value){
        errorMessage.value = 'Vyberte typ pokoje.'
        return
    }

    if (!startOfReservation.value || !endOfReservation.value) {
        errorMessage.value = 'Vyberte datum příjezdu a odjezdu.'
        return
    }

    if (startOfReservation.value >= endOfReservation.value) {
        errorMessage.value = 'Datum odjezdu musí být později než datum příjezdu.'
        return
    }

    if (members.value < 1) {
        errorMessage.value = 'Počet osob musí být alespoň 1.'
        return
    }

    isSubmitting.value = true

    try{
        const reservationDto: CreateReservationDto = {
            roomType: roomType.value,
            startOfReservation: startOfReservation.value,
            endOfReservation: endOfReservation.value,
            members: members.value,
            earlyCheckIn: earlyCheckIn.value,
            lateCheckOut: lateCheckOut.value
        }

        await createReservation(reservationDto)
        successMessage.value = 'Rezervace byla úspěšně vytvořena.'

    }catch(error){
         errorMessage.value = error instanceof Error
            ? error.message
            : 'Při vytváření rezervace nastala chyba.'
    }finally{
        isSubmitting.value = false
    }

}


</script>