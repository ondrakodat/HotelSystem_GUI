import {apiFetch} from "./apifetchWithCsrfService"
import {RoomType} from "../components/enums/RoomType"
import type {CreateReservationDto} from "../components/dtos/CreateReservationDto"


export async function createReservation(reservationDto : CreateReservationDto) {
    const response = await apiFetch('/reservation/create', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(reservationDto)
    })

    if(!response.ok) {
        throw new Error("Nepodařilo se vytvořit rezervaci.");
    }

    return response;
}