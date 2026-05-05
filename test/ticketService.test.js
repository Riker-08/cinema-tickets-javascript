import TicketService from './../src/pairtest/TicketService.js';
import TicketTypeRequest from './../src/pairtest/lib/TicketTypeRequest.js';
import InvalidPurchaseException from './../src/pairtest/lib/InvalidPurchaseException.js';

const createMockServices = () => ({
  paymentService: {
    makePayment: jest.fn(),
  },
  seatReservationService: {
    reserveSeat: jest.fn(),
  },
});

const createTicketService = () => {
  const { paymentService, seatReservationService } = createMockServices();

  return {
    paymentService,
    seatReservationService,
    ticketService: new TicketService(paymentService, seatReservationService),
  };
};

describe('TicketService', () => {
  describe('purchaseTickets', () => {
    it('takes the correct payment and reserves the correct seats for adults, children and infants', () => {
      const { ticketService, paymentService, seatReservationService } = createTicketService();

      ticketService.purchaseTickets(
        123,
        new TicketTypeRequest('ADULT', 2),
        new TicketTypeRequest('CHILD', 3),
        new TicketTypeRequest('INFANT', 1),
      );

      expect(paymentService.makePayment).toHaveBeenCalledTimes(1);
      expect(paymentService.makePayment).toHaveBeenCalledWith(123, 95);
      expect(seatReservationService.reserveSeat).toHaveBeenCalledTimes(1);
      expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(123, 5);
    });

    it('aggregates multiple requests for the same ticket type', () => {
      const { ticketService, paymentService, seatReservationService } = createTicketService();

      ticketService.purchaseTickets(
        123,
        new TicketTypeRequest('ADULT', 1),
        new TicketTypeRequest('ADULT', 2),
        new TicketTypeRequest('CHILD', 1),
      );

      expect(paymentService.makePayment).toHaveBeenCalledWith(123, 90);
      expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(123, 4);
    });

    it('allows adult-only purchases', () => {
      const { ticketService, paymentService, seatReservationService } = createTicketService();

      ticketService.purchaseTickets(123, new TicketTypeRequest('ADULT', 2));

      expect(paymentService.makePayment).toHaveBeenCalledWith(123, 50);
      expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(123, 2);
    });

    it('allows the maximum of 25 tickets', () => {
      const { ticketService, paymentService, seatReservationService } = createTicketService();

      ticketService.purchaseTickets(
        123,
        new TicketTypeRequest('ADULT', 10),
        new TicketTypeRequest('CHILD', 10),
        new TicketTypeRequest('INFANT', 5),
      );

      expect(paymentService.makePayment).toHaveBeenCalledWith(123, 400);
      expect(seatReservationService.reserveSeat).toHaveBeenCalledWith(123, 20);
    });

    it.each([
      ['account id is zero', 0, [new TicketTypeRequest('ADULT', 1)]],
      ['account id is negative', -1, [new TicketTypeRequest('ADULT', 1)]],
      ['account id is not an integer', 1.5, [new TicketTypeRequest('ADULT', 1)]],
      ['no ticket requests are supplied', 123, []],
      ['ticket count is zero', 123, [new TicketTypeRequest('ADULT', 0)]],
      ['ticket count is negative', 123, [new TicketTypeRequest('ADULT', -1)]],
      ['child ticket is bought without an adult', 123, [new TicketTypeRequest('CHILD', 1)]],
      ['infant ticket is bought without an adult', 123, [new TicketTypeRequest('INFANT', 1)]],
      [
        'there are more infants than adults',
        123,
        [new TicketTypeRequest('ADULT', 1), new TicketTypeRequest('INFANT', 2)],
      ],
      ['more than 25 tickets are requested', 123, [new TicketTypeRequest('ADULT', 26)]],
      ['request is not a TicketTypeRequest', 123, [{ type: 'ADULT', noOfTickets: 1 }]],
    ])('rejects invalid purchase when %s', (_reason, accountId, ticketTypeRequests) => {
      const { ticketService, paymentService, seatReservationService } = createTicketService();

      expect(() => ticketService.purchaseTickets(accountId, ...ticketTypeRequests))
        .toThrow(InvalidPurchaseException);
      expect(paymentService.makePayment).not.toHaveBeenCalled();
      expect(seatReservationService.reserveSeat).not.toHaveBeenCalled();
    });
  });
});