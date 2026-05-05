import TicketTypeRequest from './lib/TicketTypeRequest.js';
import InvalidPurchaseException from './lib/InvalidPurchaseException.js';
import TicketPaymentService from './../thirdparty/paymentgateway/TicketPaymentService.js';
import SeatReservationService from './../thirdparty/seatbooking/SeatReservationService.js';

const TICKET_PRICES = Object.freeze({
  ADULT: 25,
  CHILD: 15,
  INFANT: 0,
});

const MAX_TICKETS_PER_PURCHASE = 25;

export default class TicketService {
  #ticketPaymentService;

  #seatReservationService;

  constructor(
    ticketPaymentService = new TicketPaymentService(),
    seatReservationService = new SeatReservationService(),
  ) {
    this.#ticketPaymentService = ticketPaymentService;
    this.#seatReservationService = seatReservationService;
  }

  /**
   * Should only have private methods other than the one below.
   */
  purchaseTickets(accountId, ...ticketTypeRequests) {
    const ticketSummary = this.#validatePurchase(accountId, ticketTypeRequests);

    const totalAmountToPay = this.#calculatePaymentAmount(ticketSummary);
    const totalSeatsToAllocate = this.#calculateSeatsToAllocate(ticketSummary);

    this.#ticketPaymentService.makePayment(accountId, totalAmountToPay);
    this.#seatReservationService.reserveSeat(accountId, totalSeatsToAllocate);
  }

  #validatePurchase(accountId, ticketTypeRequests) {
    if (!Number.isInteger(accountId) || accountId <= 0) {
      throw new InvalidPurchaseException('accountId must be an integer greater than zero');
    }

    if (ticketTypeRequests.length === 0) {
      throw new InvalidPurchaseException('at least one ticket request is required');
    }

    const ticketSummary = {
      ADULT: 0,
      CHILD: 0,
      INFANT: 0,
    };

    ticketTypeRequests.forEach((ticketTypeRequest) => {
      if (!(ticketTypeRequest instanceof TicketTypeRequest)) {
        throw new InvalidPurchaseException('all ticket requests must be TicketTypeRequest instances');
      }

      const noOfTickets = ticketTypeRequest.getNoOfTickets();
      if (noOfTickets <= 0) {
        throw new InvalidPurchaseException('ticket quantity must be greater than zero');
      }

      ticketSummary[ticketTypeRequest.getTicketType()] += noOfTickets;
    });

    const totalTickets = Object.values(ticketSummary).reduce((total, count) => total + count, 0);
    if (totalTickets > MAX_TICKETS_PER_PURCHASE) {
      throw new InvalidPurchaseException(`cannot purchase more than ${MAX_TICKETS_PER_PURCHASE} tickets at a time`);
    }

    if (ticketSummary.ADULT === 0 && (ticketSummary.CHILD > 0 || ticketSummary.INFANT > 0)) {
      throw new InvalidPurchaseException('child and infant tickets require at least one adult ticket');
    }

    if (ticketSummary.INFANT > ticketSummary.ADULT) {
      throw new InvalidPurchaseException('each infant must be accompanied by an adult');
    }

    return ticketSummary;
  }

  #calculatePaymentAmount(ticketSummary) {
    return Object.entries(ticketSummary).reduce(
      (total, [ticketType, count]) => total + TICKET_PRICES[ticketType] * count,
      0,
    );
  }

  #calculateSeatsToAllocate(ticketSummary) {
    return ticketSummary.ADULT + ticketSummary.CHILD;
  }
}